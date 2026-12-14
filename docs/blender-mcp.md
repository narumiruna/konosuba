# Blender MCP setup sources

Pi runs in WSL, while Blender runs on Windows. This project uses the third-party [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) integration.

## Upstream instructions

The [MCP for Blender 2.5.3 README on PyPI](https://pypi.org/project/mcp-for-blender/2.5.3/) documents the standard installation command: `uvx mcp-for-blender install-addon`.

The author's [Installing the Blender Addon](https://github.com/ahujasid/mcp-for-blender#installing-the-blender-addon) section also explains how to enable **MCP for Blender** under **Edit → Preferences → Add-ons**. Press `N` in the 3D Viewport, open **MCP for Blender**, and click **Start MCP Server** if it is not running.

## Project-specific WSL setup

In WSL, use this command instead:

```sh
uvx.exe --python 3.11 mcp-for-blender install-addon
```

- **`uvx.exe`** runs the Windows executable from WSL. This installs the add-on for Windows Blender. Pi also uses `uvx.exe` to start the MCP server on Windows so it can reach Blender at `localhost:9876`. See [Microsoft Learn: Run Windows tools from Linux](https://learn.microsoft.com/en-us/windows/wsl/filesystems#run-windows-tools-from-linux).
- **`--python 3.11`** matches the existing Python selection in [`.pi/mcp.json`](../.pi/mcp.json). It is a project choice, not part of the upstream installation command.
- **`/reload`** tells Pi to read changes to `.pi/mcp.json`. See [Pi 1.10.0: MCP Servers](https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/docs/mcp.md#quick-setup).
