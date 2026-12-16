export function registerPresetCommand(program) {
    const preset = program
        .command('preset')
        .description('Link presets to a project')
        .configureHelp({ subcommandTerm: (command) => `${command.name()} ${command.usage()}` });
    // Commander only lets the last argument repeat, so the presets and the repo
    // or path are parsed as one argument.
    preset
        .command('add [preset-and-repo-or-path...]')
        .usage('<preset...> <repo-or-path>')
        .description('Link presets from a repo or a local folder')
        .action(async (args) => {
        const { presetAddCommand } = await import('../../commands/preset.js');
        await presetAddCommand(args);
    });
    preset
        .command('update [repo]')
        .usage('[repo]')
        .description('Move linked presets to the latest commit of their repos')
        .action(async (repo) => {
        const { presetUpdateCommand } = await import('../../commands/preset.js');
        await presetUpdateCommand(repo);
    });
    preset
        .command('extract <preset> <path>')
        .usage('<preset> <path>')
        .description("Move a project's setup into a new preset")
        .action(async (name, folder) => {
        const { presetExtractCommand } = await import('../../commands/preset.js');
        await presetExtractCommand(name, folder);
    });
}
//# sourceMappingURL=preset.js.map