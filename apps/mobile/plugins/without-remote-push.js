const { withEntitlementsPlist } = require('expo/config-plugins');

/** Sin push remoto (solo notificación local): así se puede firmar con un Apple ID gratuito. */
module.exports = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
