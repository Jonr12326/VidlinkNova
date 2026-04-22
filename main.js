const { app, BrowserWindow, session, ipcMain } = require('electron');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-certificate-errors');

function createWindow() {
    const win = new BrowserWindow({
        width: 1440,
        height: 900,
        backgroundColor: '#040404',
        title: 'VidLink Nova',
        autoHideMenuBar: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            webSecurity: false,
            webviewTag: true 
        }
    });

    win.maximize();

    // 🛡️ THE ULTIMATE POPUP ASSASSIN
    app.on('web-contents-created', (event, contents) => {
        // 1. Instantly deny ALL new windows
        contents.setWindowOpenHandler(() => {
            return { action: 'deny' }; 
        });

        // 2. Fullscreen interceptor
        contents.on('before-input-event', (event, input) => {
            if (input.type === 'keyDown') {
                if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
                    const focusedWin = BrowserWindow.getFocusedWindow();
                    if (focusedWin) {
                        focusedWin.setFullScreen(!focusedWin.isFullScreen());
                        event.preventDefault();
                    }
                }
                if (input.key === 'Escape') {
                    const focusedWin = BrowserWindow.getFocusedWindow();
                    if (focusedWin && focusedWin.isFullScreen()) {
                        focusedWin.setFullScreen(false);
                        event.preventDefault();
                    }
                }
            }
        });
    });

    ipcMain.on('toggle-fullscreen', () => {
        win.setFullScreen(!win.isFullScreen());
    });

    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
    session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
        details.requestHeaders['User-Agent'] = userAgent;
        callback({ cancel: false, requestHeaders: details.requestHeaders });
    });

    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        const responseHeaders = Object.assign({}, details.responseHeaders);
        delete responseHeaders['x-frame-options'];
        delete responseHeaders['X-Frame-Options'];
        callback({ cancel: false, responseHeaders: responseHeaders });
    });

    win.loadFile('index.html');
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
