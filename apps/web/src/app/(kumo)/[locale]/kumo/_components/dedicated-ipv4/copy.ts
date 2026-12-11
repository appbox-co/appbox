import type { AppKind } from "./logic"

/**
 * The dedicated IPv4 pages' text, in English and sentence case like the rest
 * of Kumo's own copy. `target` is what an address serves: an Appbox's name
 * for all its apps, or an app's name.
 */
export const COPY = {
  title: "Dedicated IPv4",
  pageDescription:
    "Give an Appbox, or one app on it, its own public IPv4 address.",
  appboxDescription:
    "Addresses on this Appbox, and the ones you own that aren't on an Appbox yet.",
  buy: "Buy an address",
  buyFor: "For which Appbox?",
  notAvailable: "Dedicated IPv4 isn't available for your account yet.",
  loadFailed: "Your addresses couldn't be loaded. Try again in a moment.",
  yourAddresses: "Your addresses",

  empty: "You don't have any dedicated IPv4 addresses yet.",
  emptyDescription:
    "Buy one in billing as an addon to your Appbox's service. It shows up here within a minute of payment, ready to assign.",
  emptyHere: "No addresses are on this Appbox, and you have none free.",
  emptyApp: "This app has no addresses of its own.",
  emptyAppDescription:
    "Assign one of your free addresses to give it one. Every port on the address goes to the app.",

  address: "Address",
  assignedTo: "Assigned to",
  usedBy: "Used by",
  traffic: "Traffic",
  status: "Status",
  actions: "Actions",
  allApps: "All apps",
  oneAppOn: (appbox: string) => `One app on ${appbox}`,
  unknownApp: (id: number) => `App ${id}`,
  notOnAppbox: "Not on an Appbox yet",
  removingHint:
    "The old server is still letting go of it, usually for a few minutes.",
  inOut: "Inbound and outbound",
  inOnly: "Inbound only",
  active: "Active",
  removing: "Being removed",
  suspended: "Suspended",
  suspendedHint:
    "Pay any overdue invoice, or contact support, to use it again.",
  unassigned: "Not assigned",
  primary: "Primary",
  copy: (address: string) => `Copy ${address}`,
  makePrimary: "Make primary",
  unassign: "Unassign",
  assign: "Assign",
  assignHere: "Assign here",
  assignAddress: "Assign an address",
  cancel: "Cancel",
  primaryLocked: "Make another of its addresses primary first.",

  kind: {
    docker: "Docker app",
    "linux-vps": "Linux VPS",
    "windows-vps": "Windows VPS"
  } satisfies Record<AppKind, string>,
  linuxRestartNote: "A Linux VPS picks up address changes when it restarts.",

  assignTitle: (address: string) => `Assign ${address}`,
  assignToAppTitle: (app: string) => `Assign an address to ${app}`,
  assignDescription:
    "The address stays yours whichever you choose, and you can move it later.",
  addressLabel: "Address",
  chooseAddress: "Choose an address",
  noFreeAddresses:
    "You have no free addresses. Buy one in billing, then assign it here.",
  appboxLabel: "Appbox",
  chooseAppbox: "Choose an Appbox",
  appboxUnavailable: "Suspended or moving",
  appboxOutsideAmsterdam: "Not in Amsterdam",
  appboxUnavailableHere:
    "This Appbox is suspended or moving, so it can't take an address right now.",
  amsterdamOnly: "Only Appboxes in Amsterdam can use dedicated IPv4.",
  useFor: "Use it for",
  useAll: "All apps",
  useOne: "One app",
  useAllHint:
    "Your apps answer on the address on the ports they already use. Web addresses on ports 80 and 443 stay on the shared proxy.",
  useOneHint: "Every port on the address goes to the app, 80 and 443 included.",
  appLabel: "App",
  chooseApp: "Choose an app",
  noApps: "This Appbox has no apps that can take an address.",
  timingAll: "Your apps answer on the address within seconds.",
  timingDocker: (app: string) =>
    `${app} answers on the address within seconds.`,
  timingWindows: (app: string) =>
    `${app} adds the address within about five minutes, without a restart.`,
  restartTitle: "Takes effect when the VPS restarts",
  restartDescription: (app: string) =>
    `${app} picks up the address the next time it starts. Restart it from its page after you assign the address.`,
  makePrimaryLabel: "Make it the primary address",
  makePrimaryHint: (target: string, current: string) =>
    `New outbound connections from ${target} will leave from this address instead of ${current}.`,
  firstIsPrimary: (target: string) =>
    `This will be the first address for ${target}, so it becomes the primary: new outbound connections from ${target} will leave from it.`,

  primaryTitle: "Change the primary address",
  primaryDescription: (target: string, address: string, current: string) =>
    `New outbound connections from ${target} will leave from ${address} instead of ${current}.`,
  unassignTitle: (address: string) => `Unassign ${address}`,
  unassignDescription: (target: string, address: string) =>
    `${target} stops answering on ${address}. The address stays yours, and you can assign it again once the server has removed it, usually within a few minutes.`,
  unassignLastAppbox:
    "This is the Appbox's last address, so its apps' outbound connections will leave from the server's shared address again.",
  unassignLastApp: (app: string) =>
    `This is the last address of ${app}, so its outbound connections will stop leaving from it.`,
  /** When the address a target's apps connect out from changes. */
  disconnects: (target: string) =>
    `Open connections from ${target} to the internet, such as IRC sessions or downloads, will be disconnected. When they reconnect, they use the new address.`,

  assigned: (address: string, target: string) =>
    `${address} is now on ${target}.`,
  restartToUse: (app: string) => `Restart ${app} to start using it.`,
  primaryChanged: (address: string) => `${address} is now the primary address.`,
  unassignedToast: (address: string) => `${address} is unassigned.`,
  appliedLater: "The server will apply the change within five minutes.",
  actionFailed: "That didn't work. Try again in a moment.",

  customPorts: (count: number) =>
    count > 0 ? `Custom ports (${count})` : "Custom ports",
  portsTitle: (address: string) => `Custom ports on ${address}`,
  portsDescription: (appbox: string) =>
    `Send a port or a range of ports on this address to one app on ${appbox}. Ports your apps already use on the address can't be forwarded.`,
  portsNone: "No custom ports yet.",
  portsNoApps: "This Appbox has no apps to send a port to.",
  portsUsed: (count: number, max: number) =>
    `${count} of ${max} custom ports used`,
  portsFull: (max: number) =>
    `This address has ${max} custom ports, the most it can have. Remove one to add another.`,
  portColumn: "Port",
  appColumn: "App",
  appPortColumn: "App port",
  samePorts: "Same ports",
  removePort: (ports: string) => `Remove ${ports}`,
  addPortTitle: "Add a port",
  protocolLabel: "Protocol",
  portLabel: "Port",
  lastPortLabel: "Last port",
  lastPortHint: "For a range only. A range keeps its port numbers on the app.",
  appPortLabel: "App port",
  appPortHint: "Leave it empty to use the same port.",
  addPort: "Add port",
  close: "Close",
  portAdded: (ports: string, app: string) => `${ports} now goes to ${app}.`,
  portRemoved: (ports: string) => `${ports} is no longer forwarded.`,

  trafficTitle: "Traffic over time",
  trafficDescription:
    "What each address sends and receives over the server's internet connection. Traffic between apps on the same server isn't counted.",
  trafficTotals: (up: string, down: string) =>
    `Last 30 days: ${up} up, ${down} down`,

  howTitle: "How it works",
  readGuide: "Read the guide",
  howAllTitle: "All apps on an Appbox",
  howAll:
    "Your apps answer on the address on the ports they already use. Web addresses on ports 80 and 443 stay on the shared proxy. Assigning takes a few seconds.",
  howOneTitle: "One app",
  howOne:
    "The address belongs to that app alone, on every port, 80 and 443 included. A Docker app gets it within seconds, a Windows VPS within about five minutes, and a Linux VPS when it next restarts.",
  howOutboundTitle: "Outbound connections",
  howOutbound:
    "New outbound connections leave from the primary address: the Appbox's for all its apps, or the app's own.",
  howPriceTitle: "Price and location",
  howPrice:
    "€5 per address per month, added to your Appbox's service in billing. Only Appboxes in Amsterdam can use dedicated IPv4 for now."
} as const
