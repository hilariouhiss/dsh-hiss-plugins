#!/usr/bin/env node
/**
 * First-party hiss-check entry for dsh-hiss-work.
 * Runs on Node with built-in modules only; never reads PATH or networks.
 */
import { run } from "../lib/conventions/check-cli.js";

process.exitCode = run(process.argv.slice(2));
