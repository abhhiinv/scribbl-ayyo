const os = require('os');

const VIRTUAL_KEYWORDS = [
  'virtual', 'vmware', 'vbox', 'hyperv', 'vethernet',
  'wsl', 'loopback', 'docker', 'tailscale', 'zerotier'
];
const VIRTUAL_MAC_PREFIXES = ['0a:00:27', '00:05:69', '00:0c:29', '00:50:56', '00:15:5d'];

function isPrivateIPv4(ip) {
  if (ip.startsWith('192.168.') || ip.startsWith('10.')) return true;
  if (ip.startsWith('172.')) {
    const second = parseInt(ip.split('.')[1], 10);
    return second >= 16 && second <= 31;
  }
  return false;
}

/**
 * Returns ranked LAN IPv4 candidates, preferring Windows Mobile Hotspot
 * (192.168.137.1) over router LAN IPs and skipping APIPA/virtual adapters.
 */
function getCandidateIPs() {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  const virtualFallback = [];

  for (const name of Object.keys(interfaces)) {
    const lowerName = name.toLowerCase();
    const isVirtualName = VIRTUAL_KEYWORDS.some(keyword => lowerName.includes(keyword));

    for (const iface of interfaces[name]) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      if (iface.address.startsWith('169.254.')) continue;

      const mac = (iface.mac || '').toLowerCase();
      const isVirtualMac = VIRTUAL_MAC_PREFIXES.some(prefix => mac.startsWith(prefix));

      if (isVirtualName || isVirtualMac) {
        virtualFallback.push(iface.address);
      } else {
        candidates.push(iface.address);
      }
    }
  }

  const rank = (ip) => {
    if (ip === '192.168.137.1') return 0;
    if (ip.startsWith('192.168.137.')) return 1;
    if (isPrivateIPv4(ip)) return 2;
    return 3;
  };

  candidates.sort((a, b) => rank(a) - rank(b));
  return candidates.length > 0 ? candidates : virtualFallback;
}

/** Returns the primary LAN/hotspot IPv4 address, or 'localhost' if none exist. */
function getLocalIP() {
  const ips = getCandidateIPs();
  return ips[0] || 'localhost';
}

module.exports = { getCandidateIPs, getLocalIP };
