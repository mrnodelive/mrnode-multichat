const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const { start, PORT } = require('./server');
const { scrape } = require('./scraper');
app.whenReady().then(() => {
  start({ scrape });
  const w = new BrowserWindow({ width: 1100, height: 720, backgroundColor: '#0d0d0d', autoHideMenuBar: true, title: 'MRnode Multichat', icon: path.join(__dirname, 'build', 'icon.png') });
  w.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  w.loadURL('http://localhost:' + PORT);
  w.on('closed', () => app.quit());
});
