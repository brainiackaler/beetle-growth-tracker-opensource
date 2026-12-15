# Contributing / 贡献 / 貢獻

Issues and pull requests are welcome. Keep changes focused, do not include
runtime data or credentials, and update all affected language documentation
when behavior or setup changes.

欢迎提交 Issue 和 Pull Request。请保持改动聚焦，不要提交运行数据或凭证；行为或
部署方式变化时，请同步更新受影响的多语言文档。

歡迎提交 Issue 與 Pull Request。請保持變更聚焦，不要提交執行資料或憑證；行為或
部署方式變更時，請同步更新受影響的多語言文件。

Before submitting:

```powershell
cd backend
mvn test

cd ..\frontend
npm ci
npm run lint
npm run build
```

Use clear commit messages and explain any database, API, privacy, or deployment
impact in the pull request.

## Source releases / 源码发布 / 原始碼發布

- Forks: target `main`. Maintainers: port reviewed changes to a branch off `origin/release` and open a same-repository PR to `release`. Update the branch and retest if the base moves. Only a verified merge publishes a source release, never a deployment. Sync `release` back to `main` by PR. Revert by PR, not by moving tags.
- 外部贡献请投 `main`。维护者从最新 `origin/release` 开分支，移入已审阅的改动并向 `release` 提同仓 PR。基线有变须更新并重测。仅验证通过的合并提交发布源码，不部署服务。通过 PR 同步回 `main`；回退也用 PR，不改标签。
- 外部貢獻請投 `main`。維護者從最新 `origin/release` 開分支，移入已審閱的變更並向 `release` 提同倉 PR。基準有變須更新並重測。僅驗證通過的合併提交發布原始碼，不部署服務。透過 PR 同步回 `main`；回退也用 PR，不改標籤。

### Maintainer checklist

1. Migration only: drain old runs. After approval, merge the workflow change into `main`, create `release` at that merge, then import `.github/release-ruleset.json` and verify enforcement before the first release PR. The file alone changes no settings. Do not rerun historical publishing workflows.
2. Check `Release PR gate` and the `Release / PR verification` receipt for the PR, head and latest base. Resolve review threads; use squash or merge commit. Verify privacy, backend, frontend and Docker checks again on the merged commit.
3. Confirm `Release / production` and the full SHA behind `build-<first 12 characters>`. Check the actual published source if any step is interrupted. Never attach credentials, runtime data or private build artifacts.
