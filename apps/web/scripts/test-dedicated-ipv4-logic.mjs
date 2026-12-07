import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import vm from "node:vm"
import ts from "typescript"

// Runs the Kumo dedicated IPv4 rules (which app gets which timing, which
// primary can't be unassigned, the order of the list, what a custom port
// sends, where a host port also answers) on plain data.
const file = new URL(
  "../src/app/(kumo)/[locale]/kumo/_components/dedicated-ipv4/logic.ts",
  import.meta.url
)
const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022
  }
})
const sandbox = { module: { exports: {} } }
sandbox.exports = sandbox.module.exports
vm.runInNewContext(outputText, sandbox)
const {
  appKind,
  canHoldAddress,
  primaryOf,
  isPrimaryLocked,
  sortAddresses,
  canForward,
  isRange,
  forwardRequest,
  forwardPorts,
  dedicatedEndpoints
} = sandbox.module.exports

/* App kinds */
assert.equal(appKind({ app_type: "docker", display_name: "Plex" }), "docker")
assert.equal(
  appKind({ app_type: "vm", display_name: "Ubuntu VPS" }),
  "linux-vps"
)
assert.equal(
  appKind({ app_type: "vm", display_name: "Windows 11 Pro VPS" }),
  "windows-vps"
)
assert.equal(
  appKind({
    app_type: "vm",
    display_name: "Custom image",
    windows_preshutdown_enabled: true
  }),
  "windows-vps"
)
// "Windows" inside a word is not the Windows catalogue app.
assert.equal(
  appKind({ app_type: "vm", display_name: "Rainwindows VPS" }),
  "linux-vps"
)

/* Apps an address can belong to */
assert.equal(canHoldAddress({ cylo_default: 0, status: "online" }), true)
assert.equal(canHoldAddress({ cylo_default: 0, status: "offline" }), true)
assert.equal(canHoldAddress({ cylo_default: 1, status: "online" }), false)
assert.equal(canHoldAddress({ cylo_default: 0, status: "deleting" }), false)

/* Primaries */
const address = (id, cylo_id, instance_id, is_primary) => ({
  id,
  address: `198.51.100.${id}`,
  cylo_id,
  instance_id,
  is_primary,
  whmcs_addon_id: null,
  removal_pending: false,
  assigned_at: null
})
const all = [
  address(10, 1, null, true), // all apps on Appbox 1, primary
  address(11, 1, null, false), // all apps on Appbox 1
  address(12, 1, 7, true), // app 7's only address
  address(13, 2, null, true), // all apps on Appbox 2, alone
  address(14, null, null, false), // on no Appbox
  address(16, 1, 8, true), // app 8, primary
  address(17, 1, 8, false) // app 8
]
const byId = (id) => all.find((a) => a.id === id)

assert.equal(primaryOf(all, { cylo_id: 1, instance_id: null })?.id, 10)
assert.equal(primaryOf(all, { cylo_id: 1, instance_id: 7 })?.id, 12)
assert.equal(primaryOf(all, { cylo_id: 1, instance_id: 9 }), undefined)
// An app's own primary is not the Appbox's, and the other way round.
assert.equal(primaryOf(all, { cylo_id: 2, instance_id: 7 }), undefined)

// Locked: a primary that shares its target with another address.
assert.equal(isPrimaryLocked(byId(10), all), true)
assert.equal(isPrimaryLocked(byId(16), all), true)
// Not locked: a primary alone in its target, even with an app's own
// addresses on the same Appbox, and anything that isn't a primary.
assert.equal(isPrimaryLocked(byId(12), all), false)
assert.equal(isPrimaryLocked(byId(13), all), false)
assert.equal(isPrimaryLocked(byId(11), all), false)
assert.equal(isPrimaryLocked(byId(14), all), false)

/* Order (Array.from: the module's arrays belong to its own context) */
assert.deepEqual(
  Array.from(sortAddresses(all), (a) => a.id),
  [10, 11, 12, 16, 17, 13, 14]
)
// Sorting leaves the input alone.
assert.deepEqual(
  all.map((a) => a.id),
  [10, 11, 12, 13, 14, 16, 17]
)

/* Custom ports */
assert.equal(canForward(byId(10)), true)
assert.equal(canForward(byId(12)), false) // an app's own address
assert.equal(canForward(byId(14)), false) // on no Appbox

// The module's objects belong to its own context, so compare them as JSON.
const request = (form) =>
  JSON.parse(
    JSON.stringify(
      forwardRequest({
        protocol: "tcp",
        portFrom: "",
        portTo: "",
        appId: 7,
        targetPort: "",
        ...form
      })
    )
  )
// Not ready without a port or an app.
assert.equal(request({}), null)
assert.equal(request({ portFrom: "8080", appId: null }), null)
// One port, to the same port or another one on the app.
assert.deepEqual(request({ portFrom: "8080" }), {
  protocol: "tcp",
  port_from: 8080,
  instance_id: 7
})
assert.deepEqual(request({ portFrom: "443", targetPort: "8443" }), {
  protocol: "tcp",
  port_from: 443,
  instance_id: 7,
  target_port: 8443
})
assert.deepEqual(request({ portFrom: "443", targetPort: "443" }), {
  protocol: "tcp",
  port_from: 443,
  instance_id: 7
})
// A range keeps its numbers, so an app port typed before it is dropped.
assert.deepEqual(
  request({
    protocol: "udp",
    portFrom: "27015",
    portTo: "27030",
    targetPort: "9000"
  }),
  { protocol: "udp", port_from: 27015, port_to: 27030, instance_id: 7 }
)
// A "range" of one port is one port.
assert.deepEqual(request({ portFrom: "25", portTo: "25" }), {
  protocol: "tcp",
  port_from: 25,
  instance_id: 7
})
// A last port that is the first port written differently is one port, so
// the dialog and the request agree on what a range is.
assert.equal(isRange({ portFrom: "443", portTo: "0443" }), false)
assert.equal(isRange({ portFrom: "443", portTo: "" }), false)
assert.equal(isRange({ portFrom: "27015", portTo: "27030" }), true)
assert.deepEqual(
  request({ portFrom: "443", portTo: "0443", targetPort: "8443" }),
  { protocol: "tcp", port_from: 443, instance_id: 7, target_port: 8443 }
)
// The API, not the form, says what is wrong with a number.
assert.deepEqual(request({ portFrom: "70000", portTo: "1" }), {
  protocol: "tcp",
  port_from: 70000,
  port_to: 1,
  instance_id: 7
})

assert.equal(
  forwardPorts({ protocol: "tcp", port_from: 8080, port_to: 8080 }),
  "TCP 8080"
)
assert.equal(forwardPorts({ protocol: "tcp", port_from: 443 }), "TCP 443")
assert.equal(
  forwardPorts({ protocol: "udp", port_from: 27015, port_to: 27030 }),
  "UDP 27015-27030"
)

/* Where a host port also answers */
const endpoints = (port, addresses = all, skip) =>
  Array.from(dedicatedEndpoints(port, addresses, 1, skip))
const web = { host_port: 30123, protocol: "tcp" }
// The Appbox's all-apps addresses (10, 11), not app 7's or app 8's own, nor
// another Appbox's or a free one.
assert.deepEqual(endpoints(web), ["198.51.100.10:30123", "198.51.100.11:30123"])
assert.deepEqual(endpoints({ host_port: 30200, protocol: "udp" }), [
  "198.51.100.10:30200",
  "198.51.100.11:30200"
])
// No protocol the server forwards: nothing.
assert.deepEqual(endpoints({ host_port: 30123, protocol: null }), [])
// After the Appbox moves server, an address still leaving the old one
// forwards nothing.
assert.deepEqual(
  endpoints(web, [{ ...byId(10), removal_pending: true }, byId(11)]),
  ["198.51.100.11:30123"]
)
// A custom port on the address takes the port, for its protocol only.
const taken = {
  ...byId(10),
  forwards: [
    {
      id: 1,
      protocol: "tcp",
      port_from: 30100,
      port_to: 30150,
      instance_id: 8,
      target_port: 30100
    }
  ]
}
assert.deepEqual(endpoints(web, [taken, byId(11)]), ["198.51.100.11:30123"])
assert.deepEqual(endpoints({ host_port: 30123, protocol: "udp" }, [taken]), [
  "198.51.100.10:30123"
])
assert.deepEqual(endpoints({ host_port: 30151, protocol: "tcp" }, [taken]), [
  "198.51.100.10:30151"
])

// A VM's console port isn't forwarded; its other ports are.
assert.deepEqual(endpoints(web, all, [30123, 30124]), [])
assert.deepEqual(endpoints(web, all, [30124]), [
  "198.51.100.10:30123",
  "198.51.100.11:30123"
])

console.log("dedicated IPv4 logic: all checks passed")
