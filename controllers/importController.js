const { pageContext } = require('./context');
const { importBackup } = require('../services/fastBudgetImport');

class ImportController {
  static async show(req, res, next) {
    try {
      const ctx = await pageContext(req);
      res.render('import', { title: 'Impor', active: 'import', ...ctx });
    } catch (e) {
      next(e);
    }
  }

  /** Receives the raw .bak bytes (sent by public/js/import.js) and answers in JSON. */
  static async upload(req, res) {
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ error: 'File kosong atau tidak terkirim.' });
    }
    try {
      const result = await importBackup(req.user.id, new Uint8Array(req.body));
      req.session.period = { preset: '12' };
      res.json({ ok: true, result });
    } catch (e) {
      console.error(e);
      res.status(422).json({ error: e.message || 'Gagal mengimpor file.' });
    }
  }
}

module.exports = ImportController;
