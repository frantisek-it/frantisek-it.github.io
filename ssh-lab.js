// ssh-lab.js – OpenVPN entry + Linux network inspection (read-only, inline prompt)

const LANG = document.documentElement.lang === 'cs' ? 'cs' : 'en';

const I18N = {
  en: {
    title: 'ssh — guest@gw-home',
    bootLines: [
      'OpenVPN 2.6.x connecting to vpn.home.arpa:1194 [UDP]',
      'TLS: Initial packet from [AF_INET]203.0.113.45:1194',
      'PUSH_REPLY: route 192.168.10.0 255.255.255.0, route 192.168.20.0 255.255.255.0, dhcp-option DNS 192.168.10.1',
      'TUN/TAP device tun0 opened (192.168.10.200/24)',
      'Initialization Sequence Completed'
    ],
    motd: [
      'Authorized access only. Session activity is logged.',
      'Help syntax: help | help <cmd> | <cmd> -h | <cmd> --help | ?'
    ].join('\n') + '\n',
    helpTable: [
      'COMMAND       - DESCRIPTION',
      'ls [path]     - list files and directories',
      'cd [path]     - change current directory',
      'pwd           - print current directory',
      'cat <file>    - display file contents',
      'grep <p> <f>  - search pattern in file',
      'clear         - clear terminal screen',
      'ip <subcmd>   - network stack (a|addr, r|route, neigh)',
      'arp           - neighbor / ARP table',
      'dig <host>    - DNS lookup',
      'host <host>   - DNS resolution',
      'ping <target> - ICMP reachability check',
      'nmap <target> - TCP port scan',
      'ssh <u@host>  - connect to remote device',
      'man <cmd>     - manual stub',
      'help          - show this command table'
    ].join('\n') + '\n',
    roError: '% Command authorization failed\n',
    denied: (u, h) => `${u}@${h}: Permission denied (publickey,password).\n`,
    noShell: (h) => `ssh: connect to host ${h} port 22: Permission denied\n`,
    closed: (h) => `Connection to ${h} closed.\n`,
    notFound: (c) => `bash: ${c}: command not found\n`,
  },
  cs: {
    title: 'ssh — guest@gw-home',
    bootLines: [
      'OpenVPN 2.6.x connecting to vpn.home.arpa:1194 [UDP]',
      'TLS: Initial packet from [AF_INET]203.0.113.45:1194',
      'PUSH_REPLY: route 192.168.10.0 255.255.255.0, route 192.168.20.0 255.255.255.0, dhcp-option DNS 192.168.10.1',
      'TUN/TAP device tun0 opened (192.168.10.200/24)',
      'Initialization Sequence Completed'
    ],
    motd: [
      'Pouze pro autorizovaný přístup. Relace se zaznamenává.',
      'Nápověda: help | help <příkaz> | <příkaz> -h | <příkaz> --help | ?'
    ].join('\n') + '\n',
    helpTable: [
      'PŘÍKAZ        - POPIS',
      'ls [cesta]    - výpis souborů a adresářů',
      'cd [cesta]    - změna aktuálního adresáře',
      'pwd           - výpis aktuální cesty',
      'cat <soubor>  - výpis obsahu souboru',
      'grep <v> <s>  - vyhledání výrazu v souboru',
      'clear         - vyčištění obrazovky',
      'ip <podpřík>  - síťový stack (a|addr, r|route, neigh)',
      'arp           - ARP / tabulka sousedů',
      'dig <host>    - DNS dotaz',
      'host <host>   - překlad názvu na IP',
      'ping <cíl>    - ověření dostupnosti (ICMP)',
      'nmap <cíl>    - sken TCP portů',
      'ssh <u@cíl>   - připojení na vzdálené zařízení',
      'man <příkaz>  - stručná dokumentace',
      'help          - vypíše tuto tabulku příkazů'
    ].join('\n') + '\n',
    roError: '% Command authorization failed\n',
    denied: (u, h) => `${u}@${h}: Permission denied (publickey,password).\n`,
    noShell: (h) => `ssh: connect to host ${h} port 22: Permission denied\n`,
    closed: (h) => `Connection to ${h} closed.\n`,
    notFound: (c) => `bash: ${c}: command not found\n`,
  }
}[LANG];

// --- Model sítě ---
const HOSTS = {
  '10.254.0.2':     { name: 'cpe-roof',   ports: [80, 443],      banner: 'HTTP/1.1' },
  '192.168.10.1':   { name: 'gw-home',    ports: [22],           banner: 'SSH-2.0-Cisco' },
  '192.168.10.2':   { name: 'sw-core',    ports: [22],           banner: 'SSH-2.0-Switch' },
  '192.168.10.10':  { name: 'srv-home',   ports: [22, 80, 443],  banner: 'Apache/2.4' },
  '192.168.20.11':  { name: 'cam-front',  ports: [554, 8080],    banner: 'RTSP/1.0' },
  '192.168.20.12':  { name: 'cam-garden', ports: [554],          banner: 'RTSP/1.0' },
  '192.168.20.50':  { name: 'iot-sensor', ports: [1883],         banner: 'MQTT' },
  '10.250.0.2':     { name: 'wg-cabin',   ports: [22],           banner: 'SSH-2.0' },
  '192.168.50.1':   { name: 'gw-cabin',   ports: [22],           banner: 'SSH-2.0-Cisco' },
  '192.168.50.15':  { name: 'cabin-cam',  ports: [554],          banner: 'RTSP/1.0' }
};

const DNS_RECORDS = {
  'gw-home.home.lab':    '192.168.10.1',
  'sw-core.home.lab':    '192.168.10.2',
  'srv-home.home.lab':   '192.168.10.10',
  'cpe-roof.home.lab':   '10.254.0.2',
  'cam-front.home.lab':  '192.168.20.11',
  'gw-cabin.cabin.lab':  '192.168.50.1',
  'cabin-cam.cabin.lab': '192.168.50.15'
};

const CLIENT_IP_INFO = [
  '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN',
  '    inet 127.0.0.1/8 scope host lo',
  '3: tun0: <POINTOPOINT,MULTICAST,NOARP,UP,LOWER_UP> mtu 1500 state UNKNOWN',
  '    inet 192.168.10.200/24 scope global tun0'
].join('\n') + '\n';

const CLIENT_ROUTES = [
  'default via 192.168.10.1 dev tun0',
  '192.168.10.0/24 dev tun0 proto kernel scope link src 192.168.10.200',
  '192.168.20.0/24 via 192.168.10.1 dev tun0',
  '192.168.50.0/24 via 192.168.10.1 dev tun0'
].join('\n') + '\n';

const NEIGH_TABLE = [
  '10.254.0.2 dev eth0 lladdr 00:1a:2b:3c:4d:99 REACHABLE',
  '192.168.10.1 dev tun0 lladdr 00:1a:2b:3c:4d:01 REACHABLE',
  '192.168.10.2 dev tun0 lladdr 00:1a:2b:3c:4d:02 REACHABLE',
  '192.168.10.10 dev tun0 lladdr 00:1a:2b:3c:4d:10 REACHABLE',
  '192.168.20.11 dev tun0 lladdr 00:1a:2b:3c:4d:20 STALE'
].join('\n') + '\n';

const SSH_PROFILES = {
  '192.168.10.1': {
    mode: 'router',
    user: 'ro_audit',
    prompt: 'gw-home> ',
    banner: 'User Access Verification\nType "help" or "?" for commands.\n\n',
    help: [
      'COMMAND              - DESCRIPTION',
      'show ip route        - routing table',
      'show ip dhcp binding - DHCP leases',
      'show interfaces      - interface status, IPs and carrier ports',
      'show arp             - router ARP / neighbor table',
      'show vpn             - site-to-site tunnel state',
      'ping <ip|host>       - ICMP reachability check',
      'exit                 - close SSH session'
    ].join('\n') + '\n',
    route: [
      'S*    0.0.0.0/0 [1/0] via 10.254.0.2, GigabitEthernet0/6',
      'C     10.250.0.0/30 is directly connected, Tunnel0',
      'C     10.254.0.0/30 is directly connected, GigabitEthernet0/6',
      'C     192.168.10.0/24 is directly connected, Vlan10',
      'C     192.168.20.0/24 is directly connected, Vlan20',
      'S     192.168.50.0/24 [1/0] via 10.250.0.2, Tunnel0'
    ].join('\n') + '\n',
    dhcp: [
      'IP address       Client ID / Hostname     Lease expiration   Type',
      '192.168.10.10    srv-home.home.lab        Static             Manual',
      '192.168.10.200   vpn-client.home.lab      23h 51m            Dynamic',
      '192.168.20.11    cam-front.home.lab       23h 14m            Manual',
      '192.168.20.12    cam-garden.home.lab      19h 02m            Manual',
      '192.168.20.50    iot-sensor.home.lab      11h 48m            Dynamic'
    ].join('\n') + '\n',
    interfaces: [
      'GigabitEthernet1    up/up   trunk(802.1Q) -> sw-core:Gi0/1 [vlans 10,20,99]',
      'Vlan10              up/up   192.168.10.1/24   carrier GigabitEthernet1',
      'Vlan20              up/up   192.168.20.1/24   carrier GigabitEthernet1',
      'GigabitEthernet0/6  up/up   10.254.0.1/30     carrier GigabitEthernet0/6 (wan)',
      'Tunnel0             up/up   10.250.0.1/30     peer 10.250.0.2'
    ].join('\n') + '\n',
    arp: [
      'Protocol  Address          Age (min)  Hardware Addr   Type   Interface (Carrier)',
      'Internet  192.168.10.2             3  001a.2b3c.4d02  ARPA   Vlan10 (Gi1)',
      'Internet  192.168.10.10            1  001a.2b3c.4d10  ARPA   Vlan10 (Gi1)',
      'Internet  192.168.10.200           0  001a.2b3c.4dc8  ARPA   Vlan10 (Gi1)',
      'Internet  192.168.20.11           18  001a.2b3c.4d20  ARPA   Vlan20 (Gi1)',
      'Internet  192.168.20.12           42  001a.2b3c.4d21  ARPA   Vlan20 (Gi1)',
      'Internet  10.254.0.2               0  001a.2b3c.4d99  ARPA   GigabitEthernet0/6'
    ].join('\n') + '\n',
    vpn: [
      'Tunnel0 (site-to-site)',
      '  local  10.250.0.1/30',
      '  peer   10.250.0.2/30 (cabin.lab.local, UDP)',
      '  remote 192.168.50.0/24',
      '  state  UP'
    ].join('\n') + '\n'
  },

  '192.168.10.2': {
    mode: 'switch',
    user: 'ro_audit',
    prompt: 'sw-core# ',
    banner: 'User Access Verification\nType "help" or "?" for commands.\n\n',
    help: [
      'COMMAND          - DESCRIPTION',
      'show vlan        - VLAN membership table',
      'show mac         - MAC address table',
      'show trunk       - 802.1Q trunk ports',
      'show interfaces  - port summary and roles',
      'ping <ip|host>   - ICMP reachability check',
      'exit             - close SSH session'
    ].join('\n') + '\n',
    vlan: [
      'VLAN Name                             Status    Ports',
      '---- -------------------------------- --------- -------------------------------',
      '1    default                          active    Gi0/7, Gi0/8',
      '10   mgmt-infra                       active    Gi0/1(T), Gi0/2',
      '20   iot-cams                         active    Gi0/1(T), Gi0/3, Gi0/4, Gi0/5',
      '99   wan-transit                      active    Gi0/1(T), Gi0/6'
    ].join('\n') + '\n',
    mac: [
      ' Mac Address    Type        Ports',
      ' ------------------------------------------',
      ' 001a.2b3c.4d01 DYNAMIC     Gi0/1',
      ' 001a.2b3c.4d10 DYNAMIC     Gi0/2',
      ' 001a.2b3c.4d20 DYNAMIC     Gi0/3',
      ' 001a.2b3c.4d21 DYNAMIC     Gi0/4',
      ' 001a.2b3c.4d50 DYNAMIC     Gi0/5',
      ' 001a.2b3c.4d99 STATIC      Gi0/6'
    ].join('\n') + '\n',
    trunk: [
      'Port        Mode             Encapsulation  Status        Native vlan  Peer',
      'Gi0/1       on               802.1q         trunking      1            gw-home:Gi1',
      '',
      'Port        Vlans allowed on trunk',
      'Gi0/1       10,20,99'
    ].join('\n') + '\n',
    interfaces: [
      'Gi0/1  connected  trunk     native 1   allowed 10,20,99  peer gw-home:Gi1',
      'Gi0/2  connected  access    vlan 10    srv-home',
      'Gi0/3  connected  access    vlan 20    cam-front',
      'Gi0/4  connected  access    vlan 20    cam-garden',
      'Gi0/5  connected  access    vlan 20    iot-sensor',
      'Gi0/6  connected  access    vlan 99    cpe-roof transit',
      'Gi0/7  notconnect access    vlan 1',
      'Gi0/8  notconnect access    vlan 1'
    ].join('\n') + '\n'
  },

  '192.168.10.10': {
    mode: 'server',
    user: 'ro_audit',
    prompt: 'ro_audit@srv-home',
    banner: 'Type "help" for commands.\n\n',
    help: [
      'COMMAND        - DESCRIPTION',
      'ls [path]      - list files and directories',
      'cd [path]      - change directory',
      'cat <file>     - read file',
      'docker ps      - running containers',
      'ip <subcmd>    - network stack (a|addr, r|route, neigh)',
      'arp            - neighbor table',
      'ping <ip|host> - ICMP reachability check',
      'exit           - close SSH session'
    ].join('\n') + '\n',
    dockerPs: [
      'CONTAINER ID   IMAGE              STATUS         PORTS                     NAMES',
      'a1b2c3d4e5f6   httpd:2.4-alpine   Up 14 days     0.0.0.0:80,443->80,443    apache-proxy',
      'f6e5d4c3b2a1   nvr-core:ro        Up 14 days     192.168.10.10:8080        nvr-cam-core'
    ].join('\n') + '\n'
  },

  '192.168.50.1': {
    mode: 'router',
    user: 'ro_audit',
    prompt: 'gw-cabin> ',
    banner: 'User Access Verification\nType "help" or "?" for commands.\n\n',
    help: [
      'COMMAND         - DESCRIPTION',
      'show ip route   - cabin routing table',
      'show interfaces - cabin interfaces',
      'show arp        - cabin ARP table',
      'show vpn        - VPN tunnel status',
      'ping <ip|host>  - ICMP reachability check',
      'exit            - close SSH session'
    ].join('\n') + '\n',
    route: [
      'C     10.250.0.0/30 is directly connected, Tunnel0',
      'C     192.168.50.0/24 is directly connected, Vlan50',
      'S     192.168.10.0/24 [1/0] via 10.250.0.1, Tunnel0'
    ].join('\n') + '\n',
    dhcp: 'pool 192.168.50.100-149\n',
    interfaces: [
      'Vlan50    up/up   192.168.50.1/24   carrier GigabitEthernet0/1',
      'Tunnel0   up/up   10.250.0.2/30     peer 10.250.0.1'
    ].join('\n') + '\n',
    arp: [
      'Protocol  Address          Age (min)  Hardware Addr   Type   Interface (Carrier)',
      'Internet  10.250.0.1               0  001a.2b3c.4d01  ARPA   Tunnel0',
      'Internet  192.168.50.15            4  001a.2b3c.7715  ARPA   Vlan50 (Gi0/1)'
    ].join('\n') + '\n',
    vpn: [
      'Tunnel0 (site-to-site)',
      '  local  10.250.0.2/30',
      '  peer   10.250.0.1/30',
      '  remote 192.168.10.0/24, 192.168.20.0/24',
      '  state  UP'
    ].join('\n') + '\n'
  }
};

const FS = {
  '/etc/resolv.conf': 'nameserver 192.168.10.1\nsearch home.lab\n',
  '/home/guest/notes.txt': 'audit account: ro_audit\ncheck ip r, ip neigh, ssh gw-home / sw-core / srv-home\n',
  '/home/guest/bin/check.sh': '#!/bin/sh\nping -c 1 192.168.10.1\n',
  '/var/log/auth.log.1': 'Dec 26 02:14:09 gw-home sshd[412]: accepted publickey for ro_audit from 192.168.10.10\n',
  '/etc/apache2/sites-enabled/000-default.conf':
    '<VirtualHost *:80>\n  ServerName lab.local\n  ProxyPass /cam/front http://192.168.20.11:8080/\n  # cabin: 192.168.50.0/24 via 10.250.0.2\n</VirtualHost>\n',
  '/containers/nvr-cam-core/config.json':
    '{\n  "rtsp_sources": ["192.168.20.11", "192.168.20.12"]\n}\n'
};

const CMD_USAGE = {
  ls: 'usage: ls [path]',
  cd: 'usage: cd [path]',
  pwd: 'usage: pwd',
  cat: 'usage: cat <file>',
  grep: 'usage: grep <pattern> <file>',
  clear: 'usage: clear',
  ip: 'usage: ip [a|addr|r|route|neigh]',
  arp: 'usage: arp',
  dig: 'usage: dig <hostname>',
  host: 'usage: host <hostname>',
  ping: 'usage: ping <ip|host>',
  nmap: 'usage: nmap [-sV] <ip|host>',
  ssh: 'usage: ssh <user@host>',
  man: 'usage: man <command>',
  help: 'usage: help [command]'
};

function getKnownDirs() {
  const dirs = new Set(['/home/guest', '/var/log', '/etc', '/etc/apache2', '/containers']);
  for (const filePath of Object.keys(FS)) {
    const parts = filePath.split('/').filter(Boolean);
    for (let i = 1; i < parts.length; i += 1) {
      dirs.add('/' + parts.slice(0, i).join('/'));
    }
  }
  return dirs;
}

function resolveHost(target) {
  if (!target) return null;
  if (HOSTS[target]) return target;
  return DNS_RECORDS[target] || null;
}

function ensureInlineStyles() {
  let style = document.getElementById('ssh-inline-style');
  if (!style) {
    style = document.createElement('style');
    style.id = 'ssh-inline-style';
    document.head.appendChild(style);
  }
  style.textContent = `
    #ssh-screen { display: block !important; overflow-y: auto; }
    #ssh-log { display: inline; white-space: pre-wrap; word-break: break-word; }
    .ssh-line { display: inline-flex; align-items: baseline; white-space: pre-wrap; word-break: break-word; }
    .ssh-prompt-inline { margin-right: 0.5ch; user-select: none; }
    .ssh-typed { white-space: pre-wrap; }
    .ssh-cursor { display: inline-block; width: 0.6ch; height: 1.05em; vertical-align: text-bottom; background: currentColor; animation: sshBlink 1s steps(1, end) infinite; }
    .ssh-input-hidden { position: absolute; width: 0; height: 0; opacity: 0; border: 0; padding: 0; }
    .ssh-input-row { display: none !important; }
    @keyframes sshBlink { 50% { opacity: 0; } }
  `;
}

function terminalMarkup() {
  return `
    <div class="ssh-window mono" id="ssh-window">
      <div class="ssh-titlebar" id="ssh-titlebar">
        <div class="ssh-title"><span>ssh</span> ${I18N.title}</div>
        <div class="ssh-controls">
          <button type="button" id="ssh-max-btn" title="Maximize">□</button>
          <button type="button" id="ssh-close-btn" title="Close">×</button>
        </div>
      </div>
      <div class="ssh-screen" id="ssh-screen">
        <span id="ssh-log"></span><span class="ssh-line" id="ssh-line"><span class="ssh-prompt-inline" id="ssh-prompt"></span><span class="ssh-typed" id="ssh-typed"></span><span class="ssh-cursor" id="ssh-cursor">&nbsp;</span></span>
      </div>
      <input class="ssh-input-hidden" id="ssh-input" type="text" autocomplete="off" spellcheck="false" />
    </div>
  `;
}

function mountUI() {
  ensureInlineStyles();
  let backdrop = document.getElementById('ssh-backdrop');
  if (backdrop) {
    const cleanBackdrop = backdrop.cloneNode(false);
    cleanBackdrop.innerHTML = terminalMarkup();
    backdrop.replaceWith(cleanBackdrop);
    return cleanBackdrop;
  }

  backdrop = document.createElement('div');
  backdrop.className = 'ssh-backdrop';
  backdrop.id = 'ssh-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Terminal');
  backdrop.innerHTML = terminalMarkup();
  document.body.appendChild(backdrop);
  return backdrop;
}

function init() {
  const openBtn = document.getElementById('ssh-open-btn');
  if (!openBtn) return;

  const cleanOpenBtn = openBtn.cloneNode(true);
  openBtn.replaceWith(cleanOpenBtn);

  const backdrop = mountUI();
  const win = document.getElementById('ssh-window');
  const titlebar = document.getElementById('ssh-titlebar');
  const screen = document.getElementById('ssh-screen');
  const logEl = document.getElementById('ssh-log');
  const lineEl = document.getElementById('ssh-line');
  const typedEl = document.getElementById('ssh-typed');
  const input = document.getElementById('ssh-input');
  const promptEl = document.getElementById('ssh-prompt');
  const closeBtn = document.getElementById('ssh-close-btn');
  const maxBtn = document.getElementById('ssh-max-btn');
  const knownDirs = getKnownDirs();

  let session = null;
  let cwd = '/home/guest';
  let booted = false;
  let busy = false;
  let timers = [];
  const history = [];
  let histIdx = -1;

  const clearTimers = () => {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  };

  const scrollBottom = () => {
    screen.scrollTop = screen.scrollHeight;
  };

  const write = (txt) => {
    logEl.textContent += txt;
    scrollBottom();
  };

  const getPrompt = () => {
    if (!session) return `guest@client:${cwd}$`;
    const basePrompt = session.profile.prompt || session.prompt || `${session.host}> `;
    if (session.profile.mode === 'server') return `${basePrompt}:${session.cwd}$`;
    return basePrompt;
  };

  const syncPromptLine = () => {
    promptEl.textContent = getPrompt();
    typedEl.textContent = input.value;
    lineEl.style.display = booted && !busy ? 'inline-flex' : 'none';
    scrollBottom();
  };

  const focusInput = () => {
    if (!busy) {
      try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
    }
  };

  const openWin = () => {
    backdrop.classList.add('is-open');
    if (!booted && !busy) {
      busy = true;
      syncPromptLine();
      clearTimers();
      I18N.bootLines.forEach((line, i) => {
        timers.push(setTimeout(() => write(line + '\n'), i * 110));
      });
      timers.push(setTimeout(() => {
        write('\n' + I18N.motd + '\n');
        booted = true;
        busy = false;
        syncPromptLine();
        focusInput();
      }, I18N.bootLines.length * 110));
    } else {
      syncPromptLine();
      focusInput();
    }
  };

  const closeWin = () => {
    backdrop.classList.remove('is-open');
  };

  cleanOpenBtn.addEventListener('click', openWin);
  closeBtn.addEventListener('click', closeWin);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeWin(); });
  win.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    focusInput();
  });
  maxBtn.addEventListener('click', () => win.classList.toggle('is-maximized'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('is-open')) closeWin();
  });

  let drag = null;
  titlebar.addEventListener('mousedown', (e) => {
    if (win.classList.contains('is-maximized') || e.target.tagName === 'BUTTON') return;
    const r = win.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    win.style.position = 'fixed';
    win.style.margin = '0';
  });
  document.addEventListener('mousemove', (e) => {
    if (!drag) return;
    win.style.left = `${Math.max(8, e.clientX - drag.dx)}px`;
    win.style.top = `${Math.max(8, e.clientY - drag.dy)}px`;
  });
  document.addEventListener('mouseup', () => { drag = null; });

  const resolvePath = (p, baseCwd) => {
    if (!p) return baseCwd;
    const base = p.startsWith('/') ? p : `${baseCwd}/${p}`;
    const parts = [];
    for (const seg of base.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') parts.pop();
      else parts.push(seg);
    }
    return '/' + parts.join('/');
  };

  const runPing = (target) => {
    const ip = resolveHost(target);
    if (!ip || !HOSTS[ip]) {
      write('From 192.168.10.1 icmp_seq=1 Destination Host Unreachable\n');
      busy = false;
      syncPromptLine();
      focusInput();
      return;
    }
    const h = HOSTS[ip];
    busy = true;
    syncPromptLine();
    timers.push(setTimeout(() => write(`64 bytes from ${ip} (${h.name}): icmp_seq=1 ttl=64 time=3.2 ms\n`), 160));
    timers.push(setTimeout(() => {
      write(`64 bytes from ${ip} (${h.name}): icmp_seq=2 ttl=64 time=4.0 ms\n`);
      busy = false;
      syncPromptLine();
      focusInput();
    }, 340));
  };

  const runRemoteCmd = (line, parts, cmd, hasHelp) => {
    const p = session.profile;

    if (cmd === 'exit') {
      const closedHost = session.host;
      session = null;
      write(I18N.closed(closedHost));
      return;
    }

    if (cmd === 'help' || cmd === '?' || hasHelp) {
      if (cmd === 'help' && parts[1]) {
        write(`${CMD_USAGE[parts[1]] || `help: no topic for ${parts[1]}`}\n`);
        return;
      }
      write(p.help);
      return;
    }

    if (cmd === 'ping') {
      if (!parts[1]) { write('usage: ping <ip|host>\n'); return; }
      runPing(parts[1]);
      return;
    }

    if (p.mode === 'router') {
      if (cmd === 'enable' || line.startsWith('conf')) { write(I18N.roError); return; }
      if (line.startsWith('show ip route')) { write(p.route); return; }
      if (line.startsWith('show ip dhcp')) { write(p.dhcp); return; }
      if (line.startsWith('show int')) { write(p.interfaces); return; }
      if (line.startsWith('show arp')) { write(p.arp); return; }
      if (line.startsWith('show vpn') || line.startsWith('show crypto')) { write(p.vpn); return; }
      write('% Invalid input detected\n');
      return;
    }

    if (p.mode === 'switch') {
      if (line.startsWith('show vlan')) { write(p.vlan); return; }
      if (line.startsWith('show mac')) { write(p.mac); return; }
      if (line.startsWith('show trunk') || line.startsWith('show interfaces trunk')) { write(p.trunk); return; }
      if (line.startsWith('show int')) { write(p.interfaces); return; }
      write('% Invalid input detected\n');
      return;
    }

    if (p.mode === 'server') {
      if (line === 'docker ps') { write(p.dockerPs); return; }
      if (cmd === 'ip' && !parts[1]) { write('usage: ip [a|addr|r|route|neigh]\n'); return; }
      if (cmd === 'ip' && (parts[1] === 'a' || parts[1] === 'addr')) { write(CLIENT_IP_INFO); return; }
      if (cmd === 'ip' && (parts[1] === 'r' || parts[1] === 'route')) { write(CLIENT_ROUTES); return; }
      if (line === 'ip neigh' || line === 'arp') { write(NEIGH_TABLE); return; }
      if (cmd === 'cd') {
        const target = resolvePath(parts[1] || '/home/guest', session.cwd);
        if (knownDirs.has(target)) { session.cwd = target; }
        else write(`bash: cd: ${parts[1]}: No such file or directory\n`);
        return;
      }
      if (cmd === 'ls') {
        const target = resolvePath(parts[1] || session.cwd, session.cwd);
        if (FS[target]) { write(`${target.split('/').pop()}\n`); return; }
        if (!knownDirs.has(target)) { write(`ls: cannot access '${parts[1] || target}': No such file or directory\n`); return; }
        const entries = new Set();
        const prefix = target === '/' ? '/' : `${target}/`;
        for (const k of Object.keys(FS)) if (k.startsWith(prefix)) entries.add(k.slice(prefix.length).split('/')[0]);
        for (const d of knownDirs) if (d.startsWith(prefix)) entries.add(d.slice(prefix.length).split('/')[0]);
        write([...entries].sort().join('  ') + '\n');
        return;
      }
      if (cmd === 'cat') {
        const fp = resolvePath(parts[1] || '', session.cwd);
        write(FS[fp] ? FS[fp] : `cat: ${parts[1]}: No such file or directory\n`);
        return;
      }
      write(I18N.notFound(cmd));
    }
  };

  const runCmd = (raw) => {
    const line = raw.trim();
    const currentPrompt = getPrompt().trimEnd();
    write(`${currentPrompt} ${raw}\n`);
    if (!line) {
      syncPromptLine();
      return;
    }

    const parts = line.split(/\s+/);
    const cmd = parts[0];
    const hasHelp = parts.includes('-h') || parts.includes('--help') || line.endsWith('?');

    if (session) {
      runRemoteCmd(line, parts, cmd, hasHelp);
      syncPromptLine();
      focusInput();
      return;
    }

    if (cmd === 'clear') { logEl.textContent = ''; syncPromptLine(); return; }
    if (cmd === 'help' || cmd === '?') {
      if (cmd === 'help' && parts[1]) {
        write(`${CMD_USAGE[parts[1]] || `bash: help: no help topics match '${parts[1]}'`}\n`);
      } else {
        write(I18N.helpTable);
      }
      syncPromptLine();
      return;
    }
    if (hasHelp) { write(`${CMD_USAGE[cmd] || `usage: ${cmd} [options] [target]`}\n`); syncPromptLine(); return; }
    if (cmd === 'pwd') { write(`${cwd}\n`); syncPromptLine(); return; }
    if (cmd === 'cd') {
      const target = resolvePath(parts[1] || '/home/guest', cwd);
      if (knownDirs.has(target)) { cwd = target; }
      else write(`bash: cd: ${parts[1]}: No such file or directory\n`);
      syncPromptLine();
      return;
    }
    if (cmd === 'ls') {
      const target = resolvePath(parts[1] || cwd, cwd);
      if (FS[target]) { write(`${target.split('/').pop()}\n`); syncPromptLine(); return; }
      if (!knownDirs.has(target)) { write(`ls: cannot access '${parts[1] || target}': No such file or directory\n`); syncPromptLine(); return; }
      const entries = new Set();
      const prefix = target === '/' ? '/' : `${target}/`;
      for (const k of Object.keys(FS)) if (k.startsWith(prefix)) entries.add(k.slice(prefix.length).split('/')[0]);
      for (const d of knownDirs) if (d.startsWith(prefix)) entries.add(d.slice(prefix.length).split('/')[0]);
      write([...entries].sort().join('  ') + '\n');
      syncPromptLine();
      return;
    }
    if (cmd === 'cat') {
      const fp = resolvePath(parts[1] || '', cwd);
      write(FS[fp] ? FS[fp] : `cat: ${parts[1]}: No such file or directory\n`);
      syncPromptLine();
      return;
    }
    if (cmd === 'grep') {
      const needle = parts[1];
      const fp = resolvePath(parts[2] || '', cwd);
      if (!needle || !FS[fp]) { write('usage: grep <pattern> <file>\n'); syncPromptLine(); return; }
      const hits = FS[fp].split('\n').filter((l) => l.includes(needle));
      write(hits.length ? hits.join('\n') + '\n' : '');
      syncPromptLine();
      return;
    }
    if (cmd === 'arp' || (cmd === 'ip' && parts[1] === 'neigh')) { write(NEIGH_TABLE); syncPromptLine(); return; }
    if (cmd === 'ip' && !parts[1]) { write('usage: ip [a|addr|r|route|neigh]\n'); syncPromptLine(); return; }
    if (cmd === 'ip' && (parts[1] === 'a' || parts[1] === 'addr')) { write(CLIENT_IP_INFO); syncPromptLine(); return; }
    if (cmd === 'ip' && (parts[1] === 'r' || parts[1] === 'route')) { write(CLIENT_ROUTES); syncPromptLine(); return; }
    if (cmd === 'dig' || cmd === 'host') {
      const name = parts[1];
      if (!name) { write(`usage: ${cmd} <hostname>\n`); syncPromptLine(); return; }
      const ip = DNS_RECORDS[name];
      write(ip ? `${name} -> ${ip}\n` : `;; connection timed out; no servers could be reached\n`);
      syncPromptLine();
      return;
    }
    if (cmd === 'ping') {
      if (!parts[1]) { write('usage: ping <ip|host>\n'); syncPromptLine(); return; }
      runPing(parts[1]);
      return;
    }
    if (cmd === 'nmap') {
      const ip = resolveHost(parts[1]);
      const h = ip && HOSTS[ip];
      if (!h) { write('nmap: invalid target\n'); syncPromptLine(); return; }
      const showVer = parts.includes('-sV');
      write(`Starting Nmap scan for ${h.name} (${ip})...\n`);
      busy = true;
      syncPromptLine();
      timers.push(setTimeout(() => {
        write(h.ports.map((port) => `${port}/tcp  open  ${showVer ? h.banner : 'tcpwrapped'}`).join('\n') + '\n');
        busy = false;
        syncPromptLine();
        focusInput();
      }, 300));
      return;
    }
    if (cmd === 'ssh') {
      const spec = parts[1] || '';
      const [user, rawHost] = spec.includes('@') ? spec.split('@') : ['guest', spec];
      const ip = resolveHost(rawHost);

      if (!ip || !HOSTS[ip]) {
        write(`ssh: Could not resolve hostname ${rawHost}: Name or service not known\n`);
        syncPromptLine();
        return;
      }

      const profile = SSH_PROFILES[ip];
      if (!profile) { write(I18N.noShell(ip)); syncPromptLine(); return; }
      if (user !== profile.user) { write(I18N.denied(user, ip)); syncPromptLine(); return; }

      session = { host: ip, profile, cwd: '/home/guest' };
      busy = false;
      write(profile.banner);
      syncPromptLine();
      focusInput();
      return;
    }
    if (cmd === 'man') {
      write(`No manual entry for ${parts[1] || 'command'}\n`);
      syncPromptLine();
      return;
    }
    write(I18N.notFound(cmd));
    syncPromptLine();
  };

  input.addEventListener('input', syncPromptLine);

  input.addEventListener('keydown', (e) => {
    if (busy) { e.preventDefault(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const val = input.value;
      if (val.trim()) { history.unshift(val); histIdx = -1; }
      input.value = '';
      typedEl.textContent = '';
      runCmd(val);
    } else if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      histIdx = Math.min(history.length - 1, histIdx + 1);
      input.value = history[histIdx];
      syncPromptLine();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      histIdx = Math.max(-1, histIdx - 1);
      input.value = histIdx === -1 ? '' : history[histIdx];
      syncPromptLine();
    }
  }, true);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}