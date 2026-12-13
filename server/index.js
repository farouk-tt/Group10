import { createApp } from './app.js';
import { config } from './config.js';
const { app } = createApp();
const { host, port } = config;
app.listen(port, host, () => console.log(`NexaBank simulation: http://${host}:${port}`));
