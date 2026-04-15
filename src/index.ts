#!/usr/bin/env bun
import { defineCommand, runMain } from "citty"
import packageJson from "../package.json"
import convert from "./commands/convert"
import install from "./commands/install"
import listCommand from "./commands/list"
import pluginPath from "./commands/plugin-path"
import sync from "./commands/sync"

const main = defineCommand({
  meta: {
    name: "compound-plugin",
    version: packageJson.version,
    description: "将 Claude Code 插件转换为其他智能体格式",
  },
  subCommands: {
    convert: () => convert,
    install: () => install,
    list: () => listCommand,
    "plugin-path": () => pluginPath,
    sync: () => sync,
  },
})

runMain(main)
