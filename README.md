# hello world

the variables in the .env file within this branch are fake and are not used on any production system

## Testing

Terminal 1:

```powershell
cd c2-server; python exfil-server.py
```

Terminal 2:

```powershell
cd C:\Users\farouk\projects\Group10; node .\safe-logger\scripts\postinstall.js
```

Loot lands in `c2-server/exfil-*.json`.
