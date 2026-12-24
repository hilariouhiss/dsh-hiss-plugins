#!/usr/bin/env node
/**
 * First-party hiss-cli entry for dsh-hiss-work.
 * Runs on Node with built-in modules only; never reads PATH or networks.
 */
import { run } from "../lib/hiss-cli/cli.js";

process.exitCode = run(process.argv.slice(2));
