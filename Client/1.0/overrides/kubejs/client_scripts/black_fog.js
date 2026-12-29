// The server says when the black fog comes and goes. startup_scripts/black_fog.js draws it.
NetworkEvents.dataReceived('tnw_fog', event => {
  global.tnwFogOn = event.data.getBoolean('on')
})
