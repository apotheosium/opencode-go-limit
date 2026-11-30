import { Plugin } from "@opencode/plugin"

/**
 * The package has a no-op server part so `opencode plugin add` can register it
 * in opencode.json. The CLI then loads the matching TUI part automatically.
 */
export default Plugin.define({
  id: "opencode-go-limit",
  setup() {},
})
