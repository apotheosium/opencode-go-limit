# opencode-go-limit

OpenCode Go allowance in the TUI sidebar: three circular speedometers for the
`rolling`, `weekly` and `monthly` limits. The percentage sits inside the arc,
the reset time underneath. Green below 60%, yellow from 60% to 85%, red at 85%
or when the window reports `limited`.

```text
Go
  Rolling      Weekly       Monthly
⢀⣤⡶⠟⠛⠻⢶⣤⡀    ⢀⣤⡶⠟⠛⠻⢶⣤⡀    ⢀⣤⡶⠟⠛⠻⢶⣤⡀
⢠⡿⠁     ⠈⢿⡄  ⢠⡿⠁     ⠈⢿⡄  ⢠⡿⠁     ⠈⢿⡄
⢼⡇  11%  ⢸⡧  ⢼⡇  4%   ⢸⡧  ⢼⡇  2%   ⢸⡧
⠸⣧       ⣼⠇  ⠸⣧       ⣼⠇  ⠸⣧       ⣼⠇
 ⠙⠁     ⠈⠋    ⠙⠁     ⠈⠋    ⠙⠁     ⠈⠋
  4:15 PM       Dec 7       Dec 30
```

## Install

Requires OpenCode 2.4.3 or newer and an OpenCode Go account.

```sh
opencode plugin add github:apotheosium/opencode-go-limit
```

Pin a release:

```sh
opencode plugin add github:apotheosium/opencode-go-limit#v1.0.0
```

Restart the TUI if the block does not appear. No manual configuration is needed.

From npm, once published:

```sh
opencode plugin add opencode-go-limit
```

Uninstall:

```sh
opencode plugin remove github:apotheosium/opencode-go-limit
```
