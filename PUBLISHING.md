# Publishing n8n-nodes-quicksop (owner steps)

n8n only verifies community nodes that are published to npm **from GitHub Actions with provenance** (rule since 1 May 2026), from a **public** GitHub repository, MIT licensed, with no runtime dependencies. This folder is the source; the public repository `BoomChukkaLaka/n8n-nodes-quicksop` is a copy of it.

## One time

1. **Public repo.** Create `n8n-nodes-quicksop` on GitHub as Public, empty (no README, licence or .gitignore). Copy this folder's files into it (Claude can push them once the repo is attached to the session).
2. **npm account** at npmjs.com with two-factor on. The npm user is the package maintainer.
3. **First publish uses a token** (trusted publishing can only be set on a package that already exists):
   - npmjs.com > Access Tokens > Generate New Token > Granular Access Token, packages "Read and write", All packages, expiry 7 days.
   - GitHub repo > Settings > Secrets and variables > Actions > New repository secret, name `NPM_TOKEN`, paste the token.
4. **Release 1.0.0:** push the tag `1.0.0` (or run `npm run release` on a PC, which bumps, tags and pushes). The Publish workflow lints, builds and runs `npm publish` with provenance.
5. **Switch to trusted publishing:** npmjs.com > package n8n-nodes-quicksop > Settings > Trusted Publisher > GitHub Actions: owner `BoomChukkaLaka`, repository `n8n-nodes-quicksop`, workflow `publish.yml`, environment blank. Then delete the `NPM_TOKEN` secret and the npm token.
6. **Check:** `npx @n8n/scan-community-package n8n-nodes-quicksop` must pass.
7. **Submit** at https://creators.n8n.io/nodes. Review takes up to 4 weeks; n8n emails progress.

## Later releases

Change code here, then copy to the public repo and run `npm run release` there (or bump `version` in package.json, commit, and push a matching tag).

## Local check

```
npm ci
npm run lint
npm test
npm run dev   # opens a local n8n with the node loaded
```
