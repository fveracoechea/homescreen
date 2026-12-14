local root = vim.fn.fnamemodify(debug.getinfo(1, "S").source:sub(2), ":p:h:h")

vim.lsp.config("homescreen_effect_tsgo", {
  cmd = { "bun", "--no-env-file", "run", "--silent", "typecheck:project", "--lsp", "--stdio" },
  cmd_cwd = root,
  filetypes = { "typescript", "typescriptreact" },
  root_dir = function(bufnr, on_dir)
    if vim.fs.root(bufnr, "bun.lock") == root then
      on_dir(root)
    end
  end,
})
vim.lsp.enable("homescreen_effect_tsgo")
