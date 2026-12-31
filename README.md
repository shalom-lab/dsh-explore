# DHS Explorer

[在线使用](https://shalom-lab.github.io/dsh-explore/) · [持续集成和部署](https://github.com/shalom-lab/dsh-explore/actions)

用于学习 The DHS Program、选择调查、发现文件与变量、比较公开指标的中英双语静态应用。以通用调查和数据结构为主线，研究案例包括抽样权重、多国生育率比较和 SIB 同母兄弟姐妹暴露。

## 本地开发

使用常规 Node.js 24 与 npm。首次运行安装依赖。已附公开快照，启动时无需 DHS 凭证或额外后端。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

自动化浏览器测试使用本机 Google Chrome 和端口 4173。先退出占用该端口的 preview，再运行以下命令。

```sh
VITE_BASE=/dsh-explore/ npm run build
VITE_BASE=/dsh-explore/ npm run e2e
```

## GitHub Pages

本地项目名称为 dhs-explore，远程仓库名称为 dsh-explore。部署使用 .github/workflows/pages.yml。在仓库 Settings → Pages 将 Source 设为 GitHub Actions。向 main 推送或手动运行工作流后，流水线安装依赖、测试、构建、执行 Chrome 验收，将 dist 上传并部署到 github-pages 环境，再检查首页和孟加拉国查询快照。PR 只验证。工作流按仓库名生成 VITE_BASE，路由使用 URL hash，分享链接可直接打开。部署根域名时改为 /。回滚时 revert 对应提交并推送 main。

## 数据与接口

[DHS API Reference](https://api.dhsprogram.com/) · [源代码中的查询与分页](src/queries.js) · [客户端和标准化](src/model.ts)

| 入口 | 内容与关联 |
| --- | --- |
| countries | DHS_CountryCode 关联调查。ISO2、ISO3 独立保留，缺失不自动补齐 |
| surveys | surveyStatus=all 包括进行中调查。默认接口只有可查询指标的调查。SurveyYear 用于匹配，跨年展示 SurveyYearLabel |
| datasets | 通过 SurveyId 关联。文件键为 SurveyId 和 FileName。FileSize 是字节，分格式计数。只能生成申请清单 |
| indicators | 指标定义、口径、分母和主题。可按 surveyIds 查询 |
| data | 用 indicatorIds、countryIds 或 surveyIds 查询。默认全国估计。背景和地区分层分别展示，不跨组平均 |
| surveycharacteristics | SurveyCharacteristicID 对接调查内以逗号分隔的编号 |
| publications | SurveyId 对接报告。调查问卷优先查看报告附录 |
| geometry | DHS 边界 WKT 查询。全球底图独立使用 Natural Earth / world-atlas 50m，按 ISO3 关联 |
| tags / dataupdates / info | 主题标签、更新记录和版本。更新端点返回量由服务控制 |

所有请求从 https://api.dhsprogram.com/rest/dhs/ 发出。自动遍历 Page 和 TotalPages 并检查 RecordCount。快照内 Data 合并了所有页，Page 和 RecordsReturned 描述第一页，额外提供 query 和 updated。IndexedDB 缓存目录和查询，data 查询一天，其他查询七天。首页刷新从 API 重建目录，失败保留上一版。API 实验室示例优先读快照，发送按钮发起真实请求，失败有缓存时标明 Offline。初始目录使用相同版本的本地 JSON。首次访问需要能取得本站静态资源。

## 数据维护

```sh
npm run prefetch
python3 scripts/phases.py
python3 scripts/dictionary.py
npm test
```

预取脚本按端点校验后写入 public/data。更新后检查差异再提交。外部服务故障时保留已验证的版本。phases.py 用官方 [Available Datasets](https://www.dhsprogram.com/data/available-datasets.cfm) 中的 SurveyNum 链接匹配 Phase、Recode 和可用性。没有匹配的轮次显示未知。HIV/Other Biomarkers 为合并标记。DHS 网站目录和 World Bank DDI 单独更新，网页刷新不会重抓它们。

变量定义在 src/learn.tsx 的 names、codes 和 variables 中维护。新增时核对 [DHS-7 Recode Manual](https://www.dhsprogram.com/pubs/pdf/DHSG4/Recode7_DHS_10Sep2018_DHSG4.pdf)、对应 Recode Map、问卷和报告。scripts/dictionary.py 从 [World Bank 3825](https://microdata.worldbank.org/catalog/3825/data-dictionary) 提取目标变量的英文标签、文件名和字段 ID 到 src/bd.json。扩充 keys 后重新生成，保留 NA 前缀，检查同名字段与宽表后缀。其他调查需按 SurveyId 新增经过确认的字典与映射，不能复用孟加拉国的字段证明。有效观测必须在授权数据中另行检查。未核实的缺失值、编码、适用轮次按未知处理。

## 使用边界

- 目录含地区和进行中的调查，调查总数和已有指标、可用文件数口径不同。文件访问须遵守 [DHS 数据申请规则](https://www.dhsprogram.com/data/Access-Instructions.cfm)。此站不存账号、密码或微观数据。请勿提交获批文件。
- 覆盖分析读取 CSV 或 XLSX 第一张表。ISO3 或 ISO2 优先，其次是没有提供代码时的英文国名。按国家去重，首行优先，保留无法匹配的国家。人口需非负、无缺失且合计大于零。必需文件取交集，热图分别统计。参考年窗口包含边界，同距离优先较新年份。输入仅保留在当前页面内存中，切换页面需重新选择文件。
- 模拟以 2019 年为例，简化为常住成员、整岁与同日生日。CR 仅模拟默认父母配对。SIB 的 PR 方法仅在未满 18 岁且有效母亲行号可辨时识别同胞。缺失单列。示例 R 代码假设已核对列名、资格和特殊码。不能直接推广到所有国家或阶段。
- 全国公开指标的定义、单位及参考期以官方来源为准。中文搜索使用主题和关键词词表。指标定义及官方标签保留英文。地图无映射地区可从国家列表查询。
- URL 可分享公开筛选条件和详情，不共享家庭编辑、上传文件、勾选清单或个体数据。

The DHS Program Indicator Data API, The Demographic and Health Surveys (DHS) Program. ICF. Originally funded by the United States Agency for International Development (USAID). Available from api.dhsprogram.com. Access dates are stored in each snapshot.

## 学院与时间轴

[DHS 学院](https://shalom-lab.github.io/dsh-explore/#academy) 的 13 节课按四个主题排列。可在课程目录或全局搜索中输入 V005、PSU 等关键词。每节课答对自测后在浏览器 localStorage 保存已通过的章节编号，不上传进度。src/course.ts 维护课程、题目和搜索词，src/academy.tsx 维护交互示例。

[时间轴](https://shalom-lab.github.io/dsh-explore/#timeline?order=near) 中的调查选择规则决定每个国家选哪次调查，排序指标决定国家顺序。导出时 ReferenceYear 是参考年，Delta 为匹配调查年减参考年，YearGap 为其绝对值。按年份差距排序时未匹配的国家始终置后。SurveyCount 为调查年份及文件等筛选条件下的调查数，参考年窗口只参与选取匹配调查。
