// A stand-in for an access webhook (ACCESS_HOOK_URL), which Overleaf asks at
// every login and again while a user is active. It allows everybody the tests
// did not refuse, and checks the token Overleaf sends.
//
// Port 443 serves access-hook.example.com over TLS, see
// services/lib/mock-server.mjs. Port 8080 is the control API for the tests
// (http://access-hook-mock:8080/_mock/...): refuse and allow users, stop
// answering, give a user limits, list the requests.

import { HttpError, listen, send } from './lib/mock-server.mjs'

const TOKEN = process.env.ACCESS_HOOK_MOCK_TOKEN

let requests, denied, features, down

function reset() {
  requests = []
  denied = {}
  features = {}
  down = false
}
reset()

const hook = [
  [
    'POST',
    /^\/access$/,
    ({ req, res, body }) => {
      requests.push(body)
      if (down) throw new HttpError(503, 'Service Unavailable')
      if (req.headers.authorization !== `Bearer ${TOKEN}`) {
        throw new HttpError(401, 'Unauthorized')
      }
      if (body.email in denied) {
        return send(res, 200, { action: 'deny', message: denied[body.email] })
      }
      send(res, 200, { action: 'allow', features: features[body.email] })
    },
  ],
]

const control = [
  [
    'POST',
    /^\/_mock\/reset$/,
    ({ res }) => {
      reset()
      send(res, 204)
    },
  ],
  // Body: { email, message }, the message is optional
  [
    'POST',
    /^\/_mock\/deny$/,
    ({ res, body }) => {
      denied[body.email] = body.message
      send(res, 204)
    },
  ],
  // Body: { email }
  [
    'POST',
    /^\/_mock\/allow$/,
    ({ res, body }) => {
      delete denied[body.email]
      send(res, 204)
    },
  ],
  // Body: { email, features }, the limits that go with the allow
  [
    'POST',
    /^\/_mock\/features$/,
    ({ res, body }) => {
      features[body.email] = body.features
      send(res, 204)
    },
  ],
  // Body: { down }, true answers every request with a 503
  [
    'POST',
    /^\/_mock\/down$/,
    ({ res, body }) => {
      down = body.down === true
      send(res, 204)
    },
  ],
  // What Overleaf asked, in order
  [
    'GET',
    /^\/_mock\/requests$/,
    ({ res }) => {
      send(res, 200, { requests })
    },
  ],
]

listen({ name: 'access hook mock', routes: hook, control })
