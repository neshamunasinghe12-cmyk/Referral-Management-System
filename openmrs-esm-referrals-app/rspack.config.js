const config = require('openmrs/default-rspack-config');

// @openmrs/esm-patient-common-lib ships raw TypeScript under src/
config.scriptRuleConfig.exclude = /node_modules[\\/](?!@openmrs[\\/]esm-patient-common-lib)/;

module.exports = config;
