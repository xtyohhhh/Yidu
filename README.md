# 已读 · 往日海岸

一款把日常随记和待办慢慢画成风景的离线 Android 应用。记下一件小事，点「全部已读」，一片海会在 18 秒里出现。也可以不写任何东西，给今天留白。

![同一天的记录、转场、海岸和往日画廊。浏览器版示例](docs/preview.jpg)

## 怎么试

1. 打开 [网页版入口](app/src/main/assets/index.html)。本地下载工程后，使用现代浏览器直接打开该文件。点「看示例」无需录入，示例不会写入个人日记。
2. 新增一条随记、两件待办。轻触第一件完成，长按第二件选择「留到明天」。首页展示最近两条随记和三件待办，「全部记录」里能查看和修改完整列表。
3. 选择今天的心情，点「全部已读」。轻触画面可暂停，拖动进度条或点「倒放」可回到开头。点右上角「看变化」，可以跳到折线化山、横轴成浪、待办框拼船或点亮桅灯的时刻。海岸成形后，可以保存无字壁纸。
4. 打开「往日海岸」，选一个日期查看记录或回放。当天可以继续增删改并重新收好，按天保留一版。往日只读，也可以二次确认后删除那一天。

**跨日规则**　只有明确选择「留到明天」的待办会顺延。过了午夜再次回到首页时，尚未收好的日记会自动收好，顺延项以未完成状态出现在下一次使用的当天。隔几天再打开也只复制一次，不补造中间日期。已顺延的记录独立保存。编辑途中跨日，会先询问是否把草稿记在新的一天。

**数据存放**　Android 使用应用私有目录下的 SQLite，默认光景保存在 SharedPreferences。桌面试用版使用浏览器本地存储。两端独立，互不自动同步。更换浏览器、移动网页、清理网站数据或卸载应用都可能使记录不可用。应用不读取真实消息或设备使用时长，未请求网络、相机和录音权限。主动导出的 PNG 放入相册或浏览器下载目录。

## 记录怎样变成海岸

- 随记变成云。记录时间按本地一天投射到 18 个采样位置，邻近时刻平滑叠加，让折线向上长成山脊。图表的横轴向下推开一层层波浪，最后停在海天交界处。
- 一天最多一艘船。首页的待办框折成船身。没有待办时，海面保持空旷。待办都还没做完时，小船收帆停在水上。
- 勾选完成后，勾号会展开为帆，船驶过时留下金色航迹。只要有一件选择「留到明天」，箭头就会点亮桅灯。完成和顺延可以同时出现。首页最多显示三个待办框，全部待办都计入扬帆、航迹与桅灯。
- 调整完成状态不会改变当天的山形与天色。0.3 直接读取旧日记与归档光景，按新构图重绘往日海岸，已导出的壁纸保持原样。
- 结束时刻、心情、默认光景决定光色。优先采用当天心情，其次采用个人偏好。选择「随时间」时，05:00 至 11:29 为晨雾，11:30 至 18:59 为余晖，其余时间为月色。播放过程中切换天色只影响预览和本次导出。
- 重播使用当时的记录、日期、光景和确定性种子。三套光色和海湾插画的来源见[原型艺术调研](艺术调研.md)。数字角标在功能版中代表记录总数。

## 开发与调整

| 层次 | 代码 | 用途 |
| --- | --- | --- |
| 日记规则 | [journal.js](app/src/main/assets/journal.js) | 记录校验、编辑、顺延、归档与冲突处理 |
| 海岸参数 | [coast.js](app/src/main/assets/coast.js) | 从日期与记录计算风景、颜色及节奏 |
| 首页和画廊 | [index.html](app/src/main/assets/index.html) · [journal.css](app/src/main/assets/journal.css) · [home.js](app/src/main/assets/home.js) | 界面、操作和页面切换 |
| 镜头与插画 | [film.js](app/src/main/assets/film.js) · [sea.js](app/src/main/assets/sea.js) | 读取首页元素位置、时间轴、重播、分层绘制、壁纸 |
| Android | [Java 源码](app/src/main/java/art/pocket/yidu) · [XML 布局](app/src/main/res/layout) | Activity、Intent 返回值、ListView 与 BaseAdapter、长按菜单、编辑对话框、数据库事务和相册导出 |

主要页面由 Android WebView 显示随包分发的本地画布和页面控件。列表与编辑在 Android 使用单独的原生 Activity，网页版用本地表单代替。应用通过同一份日记规则处理操作。改版通常只需调整布局和绘制层。如果需要改变字段或海岸参数算法，需保留旧版数据的读取和回放规则。

## 构建与验证

配置 Android SDK 37 和兼容的 JDK，Windows 可使用 Android Studio 的 JBR。在项目根目录执行以下命令。首次运行需联网解析构建依赖。

```powershell
.\gradlew.bat :app:assembleRelease :app:lintRelease :app:testDebugUnitTest
node.exe --test .\测试\journal.test.cjs
.\gradlew.bat -PnativeTests :app:testDebugUnitTest
```

试装包生成在 `app/build/outputs/apk/release/app-release.apk`。最低 Android 10，建议使用更新的系统 WebView。试装包沿用本地调试签名，密钥不随源码分发。包名 `art.pocket.yidu.journal` 可与 0.1 原型并存。

可选的 Android 测试使用 Robolectric 的 API 35 环境，覆盖 SQLite 事务、旧版本写入拒绝、原生列表、只读状态和编辑返回。浏览器回归脚本见 [browser.py](测试/browser.py)，参数依次为 Chrome 可执行文件、入口 HTML、截图输出目录和可选的 APK 组装页面。需要 Python 与 Playwright。使用 [VerifyBundle.java](测试/VerifyBundle.java) 和应用内的 StageDocument 从安装包读取已打包页面，浏览器中的桥接通过模拟接口验证。以上不替代物理手机上的 WebView 流畅度、手势和相册写入检查。

## 依赖与参考

- [AndroidX Activity](https://developer.android.com/jetpack/androidx/releases/activity) 1.10.1，在 MainActivity 里接收编辑结果和处理系统返回手势。通过 Gradle 引入，未修改库源码。
- 使用 Android 的 [SQLiteOpenHelper](https://developer.android.com/reference/android/database/sqlite/SQLiteOpenHelper)、[本地 WebView 内容加载](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) 和 [MediaStore](https://developer.android.com/training/data-storage/shared/media)。
- 构建工具沿用标准 Gradle Wrapper 9.5.0、Android Gradle Plugin 9.3.0。JUnit 4.13.2、[Robolectric 4.18](https://robolectric.org/getting-started/)、Node 测试运行器与 Playwright 仅用于验证。画面由 Canvas 2D 生成，未打包外部影片、音乐或版画图片。
