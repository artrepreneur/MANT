const yargs = require("yargs/yargs")(process.argv.slice(2));

const argv = yargs
  .option("vault", { type: "array", demandOption: true, describe: "vault names" })
  .option("addresses", { type: "array", demandOption: true, describe: "comma-sep list" })
  .option("amounts", { type: "array", demandOption: true, describe: "comma-sep list" })
  .help().argv;

console.log("Parsed argv:", JSON.stringify(argv, null, 2));