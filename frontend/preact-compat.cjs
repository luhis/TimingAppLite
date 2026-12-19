// Gatsby patches React.createElement for its Head API; Preact 11 exports are read-only.
module.exports = { ...require("preact/compat") };
