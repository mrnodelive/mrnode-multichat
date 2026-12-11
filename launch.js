const path = require('path'), { spawn } = require('child_process');
const { start, PORT } = require('./server');
const { scrape, findChrome, findEdge } = require('./chrome');
start({ scrape });
const exe = findEdge() || findChrome();
if (exe) {
  setTimeout(() => {
    const c = spawn(exe, ['--app=http://localhost:' + PORT, '--user-data-dir=' + path.join(__dirname, '.profile', 'app'), '--window-size=1100,720', '--no-first-run'], { stdio: 'ignore' });
    c.on('exit', () => process.exit());
  }, 800);
} else console.log('No encontré Chrome/Edge: abre http://localhost:' + PORT + ' en tu navegador.');
