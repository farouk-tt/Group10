// Ordering keeps login public, customer APIs authenticated, and admin APIs role guarded.
export function registerRoutes(
  app,
  { authController, bankingController, profileController, adminController },
  { auth, admin, throttle },
) {
  app.get('/api/health', authController.health);
  app.post('/api/auth/register', throttle, authController.register);
  app.post('/api/auth/login', throttle, authController.login);
  app.get(['/api/auth/session', '/api/auth/me'], auth, authController.currentSession);
  app.post('/api/auth/logout', auth, authController.logout);
  app.use('/api', auth);
  app.get('/api/accounts', bankingController.accounts);
  app.get('/api/accounts/:id', bankingController.account);
  app.get('/api/profile', profileController.read);
  app.get('/api/recipients', bankingController.recipients);
  app.get('/api/transactions', bankingController.transactions);
  app.get('/api/transactions/:id', bankingController.transaction);
  app.get('/api/dashboard', bankingController.dashboard);
  app.post('/api/transfers', bankingController.transfer);
  app.patch('/api/profile', profileController.update);
  app.post('/api/profile/password', profileController.changePassword);
  app.use('/api/admin', admin);
  app.get('/api/admin/overview', adminController.overview);
  app.get('/api/admin/customers', adminController.customers);
  app.patch('/api/admin/customers/:id', adminController.updateCustomer);
  app.get('/api/admin/accounts', adminController.accounts);
  app.post('/api/admin/accounts', adminController.createAccount);
  app.patch('/api/admin/accounts/:id', adminController.updateAccount);
  app.get('/api/admin/transactions', adminController.transactions);
  app.get('/api/admin/logs', adminController.logs);
}
