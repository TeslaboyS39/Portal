const { Op } = require('sequelize');
const { sequelize, Category, Transaction } = require('../models');
const { pageContext, formErrorMessage } = require('./context');
const { backTo } = require('../middlewares/auth');
const { categoryDetail } = require('../services/analytics');

async function findOwn(req, id) {
  const c = await Category.findOne({ where: { id: Number(id) || 0, UserId: req.user.id } });
  if (!c) throw new Error('Kategori tidak ditemukan.');
  return c;
}

async function assertNameFree(UserId, type, name, exceptId = 0) {
  const clash = await Category.findOne({
    where: { UserId, type, id: { [Op.ne]: exceptId }, [Op.and]: sequelize.where(sequelize.fn('lower', sequelize.col('name')), name.toLowerCase()) },
  });
  if (clash) throw new Error(`Nama "${name}" sudah dipakai.`);
}

function respondError(req, res, next, e, fallback) {
  const msg = formErrorMessage(e);
  if (!msg) return next(e);
  req.flash(msg, 'error');
  res.redirect(backTo(req, fallback));
}

class CategoryController {
  static async list(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const { L, P } = ctx;
      const tot = {}, cnt = {};
      for (const t of L.tx) {
        cnt[t.cid] = (cnt[t.cid] || 0) + 1;
        if (t.m >= P.from && t.m <= P.to) tot[t.cid] = (tot[t.cid] || 0) + t.v;
      }
      const groups = ['expense', 'income'].map((type) => ({
        type,
        label: type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        parents: ctx.dialog.cats[type].map((p) => {
          const kids = p.children.map((c) => ({ ...c, total: tot[c.id] || 0, count: cnt[c.id] || 0 }));
          const own = { total: tot[p.id] || 0, count: cnt[p.id] || 0 };
          return { ...p, own, children: kids, total: own.total + kids.reduce((s, c) => s + c.total, 0) };
        }),
      }));
      res.render('categories', { title: 'Kategori', active: 'categories', ...ctx, groups });
    } catch (e) {
      next(e);
    }
  }

  static async detail(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const cat = ctx.L.catById.get(Number(req.params.id));
      if (!cat) return res.status(404).render('error', { title: 'Kategori tidak ditemukan', message: 'Kategori ini tidak ada atau bukan milikmu.' });
      const parent = cat.ParentId ? ctx.L.catById.get(cat.ParentId) : null;
      res.render('category', {
        title: cat.name,
        active: 'categories',
        ...ctx,
        cat,
        parent,
        d: categoryDetail(ctx.L, ctx.P, cat),
      });
    } catch (e) {
      next(e);
    }
  }

  static async create(req, res, next) {
    try {
      const name = String(req.body.name || '').trim();
      if (!name) throw new Error('Nama kategori wajib diisi.');
      let type = req.body.type === 'income' ? 'income' : 'expense';
      let ParentId = null;
      if (req.body.ParentId) {
        const parent = await findOwn(req, req.body.ParentId);
        if (parent.ParentId) throw new Error('Subkategori tidak bisa punya subkategori lagi.');
        ParentId = parent.id;
        type = parent.type;
      }
      await assertNameFree(req.user.id, type, name);
      const position = await Category.count({ where: { UserId: req.user.id, type, ParentId } });
      await Category.create({ UserId: req.user.id, name, type, ParentId, position });
      req.flash(`Kategori ${name} ditambahkan.`);
      res.redirect(backTo(req, '/categories'));
    } catch (e) {
      respondError(req, res, next, e, '/categories');
    }
  }

  static async update(req, res, next) {
    try {
      const cat = await findOwn(req, req.params.id);
      const name = String(req.body.name || '').trim();
      if (!name) throw new Error('Nama kategori wajib diisi.');
      await assertNameFree(req.user.id, cat.type, name, cat.id);
      const changes = { name };
      if (cat.ParentId && req.body.ParentId) {
        const parent = await findOwn(req, req.body.ParentId);
        if (parent.ParentId || parent.type !== cat.type) throw new Error('Kategori induk tidak valid.');
        changes.ParentId = parent.id;
      }
      await cat.update(changes);
      req.flash('Kategori diubah.');
      res.redirect(backTo(req, '/categories'));
    } catch (e) {
      respondError(req, res, next, e, '/categories');
    }
  }

  /** Deletes a category after moving its transactions to another one of the same type. */
  static async destroy(req, res, next) {
    try {
      const cat = await findOwn(req, req.params.id);
      const kids = await Category.count({ where: { ParentId: cat.id } });
      if (kids) throw new Error(`Hapus atau pindahkan dulu ${kids} subkategori di ${cat.name}.`);
      const used = await Transaction.count({ where: { CategoryId: cat.id } });
      await sequelize.transaction(async (transaction) => {
        if (used) {
          const target = await findOwn(req, req.body.moveTo);
          if (target.id === cat.id || target.type !== cat.type) throw new Error('Pilih kategori tujuan yang lain dengan jenis yang sama.');
          await Transaction.update({ CategoryId: target.id }, { where: { CategoryId: cat.id }, transaction });
        }
        await cat.destroy({ transaction });
      });
      req.flash(used ? `Kategori ${cat.name} dihapus; ${used} transaksinya dipindahkan.` : `Kategori ${cat.name} dihapus.`);
      res.redirect('/categories');
    } catch (e) {
      respondError(req, res, next, e, '/categories');
    }
  }
}

module.exports = CategoryController;
