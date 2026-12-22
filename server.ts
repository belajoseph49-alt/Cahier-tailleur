import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createOrderForUid,
  deleteOrderForUid,
  getAtelierDataForUid,
  importOrdersForUid,
  recordPaymentForUid,
  setOrderDeliveredForUid,
  updateOrderForUid,
  updateUserSettings,
} from './src/db/atelier.ts';
import {
  isValidLang,
  parseBackupJson,
  validateOrderInput,
} from './src/utils/tailor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.use(express.json({ limit: '2mb' }));

// Health endpoint (does not probe DB at startup)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/atelier', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await getAtelierDataForUid(
      req.user!.uid,
      req.user!.email ?? '',
    );
    res.json(data);
  } catch (error) {
    console.error('GET /api/atelier failed:', error);
    res.status(500).json({ error: 'Impossible de charger vos commandes.' });
  }
});

app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const atelier = typeof body.atelier === 'string' ? body.atelier : undefined;
    const lang = isValidLang(body.lang) ? body.lang : undefined;
    const updated = await updateUserSettings(
      req.user!.uid,
      req.user!.email ?? '',
      { atelier, lang },
    );
    res.json(updated);
  } catch (error) {
    console.error('PUT /api/settings failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer les paramètres.' });
  }
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const payload = {
      nom: typeof b.nom === 'string' ? b.nom : '',
      tel: typeof b.tel === 'string' ? b.tel : '',
      habit: typeof b.habit === 'string' ? b.habit : '',
      prix: Number(b.prix),
      paye: Number(b.paye ?? 0),
      date: typeof b.date === 'string' ? b.date : '',
      livre: Boolean(b.livre),
      m: b.m && typeof b.m === 'object' ? b.m : {},
      autres: typeof b.autres === 'string' ? b.autres : '',
    };
    const err = validateOrderInput(payload, 'fr');
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const created = await createOrderForUid(
      req.user!.uid,
      req.user!.email ?? '',
      payload,
    );
    res.status(201).json({ order: created });
  } catch (error) {
    console.error('POST /api/orders failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer la commande.' });
  }
});

app.put('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  try {
    const b = req.body ?? {};
    const payload = {
      nom: typeof b.nom === 'string' ? b.nom : '',
      tel: typeof b.tel === 'string' ? b.tel : '',
      habit: typeof b.habit === 'string' ? b.habit : '',
      prix: Number(b.prix),
      paye: Number(b.paye ?? 0),
      date: typeof b.date === 'string' ? b.date : '',
      livre: typeof b.livre === 'boolean' ? b.livre : undefined,
      m: b.m && typeof b.m === 'object' ? b.m : {},
      autres: typeof b.autres === 'string' ? b.autres : '',
    };
    const err = validateOrderInput(payload, 'fr');
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const updated = await updateOrderForUid(
      req.user!.uid,
      req.user!.email ?? '',
      orderId,
      payload,
    );
    if (!updated) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    res.json({ order: updated });
  } catch (error) {
    console.error('PUT /api/orders/:id failed:', error);
    res.status(500).json({ error: 'Impossible de modifier la commande.' });
  }
});

app.post(
  '/api/orders/:id/payments',
  requireAuth,
  async (req: AuthRequest, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Vérifiez le montant.' });
      return;
    }
    try {
      const result = await recordPaymentForUid(
        req.user!.uid,
        req.user!.email ?? '',
        orderId,
        amount,
      );
      if (result.error === 'not_found') {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      if (result.error === 'invalid_amount') {
        res.status(400).json({ error: 'Vérifiez le montant.' });
        return;
      }
      res.json({ order: result.order });
    } catch (error) {
      console.error('POST /api/orders/:id/payments failed:', error);
      res.status(500).json({ error: 'Impossible d’enregistrer le paiement.' });
    }
  },
);

app.patch(
  '/api/orders/:id/delivered',
  requireAuth,
  async (req: AuthRequest, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    try {
      const updated = await setOrderDeliveredForUid(
        req.user!.uid,
        req.user!.email ?? '',
        orderId,
        Boolean(req.body?.livre),
      );
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('PATCH /api/orders/:id/delivered failed:', error);
      res.status(500).json({ error: 'Impossible de mettre à jour la livraison.' });
    }
  },
);

app.delete('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  try {
    const deleted = await deleteOrderForUid(
      req.user!.uid,
      req.user!.email ?? '',
      orderId,
    );
    if (!deleted) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/orders/:id failed:', error);
    res.status(500).json({ error: 'Impossible de supprimer la commande.' });
  }
});

app.post('/api/import', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = parseBackupJson(JSON.stringify(req.body ?? {}));
    if (!parsed) {
      res.status(400).json({ error: 'Ce fichier n’est pas une sauvegarde.' });
      return;
    }
    const merged = await importOrdersForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.cmd,
      parsed.atelier,
      isValidLang(req.body?.lang) ? req.body.lang : undefined,
    );
    res.json(merged);
  } catch (error) {
    console.error('POST /api/import failed:', error);
    res.status(500).json({ error: 'Impossible d’importer la sauvegarde.' });
  }
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cahier du tailleur running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
