/**
 * P2S kid workshop — Client half.
 *
 * One left-sidebar entry (`sidebar.panellist` id `p2s-kid`) plus the panel it
 * opens (`main` key `p2s-kid`). Single file, plain JavaScript, no build step:
 * only `require('react')` and browser APIs.
 *
 * The board lives on the Host half's same-origin routes:
 *   GET  /api/magic-house/state
 *   GET  /api/magic-house/ideas
 *   POST /api/magic-house/state
 * "让 AI 帮我想" hands the idea to the conversation through `ctx.uiWorkspace`.
 */
window.__ModuleLoader__.load({
  id: 'dsh-3d-magic-house',
  factory: function (require) {
    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useRef = React.useRef

    var NS = 'magic-house'
    var STATE_API = '/api/magic-house/state'
    var IDEAS_API = '/api/magic-house/ideas'

    var ZH = {
      'menu': '3D造梦工场',
      'title': '3D造梦工场',
      'sub': '256 × 256 × 256 毫米 · 0.4 毫米喷嘴 · 常用 PLA',
      'stars': '颗星星',
      'spin': '换一个创意',
      'spinHeading': '创意转盘',
      'spinHint': '主题 + 功能 + 限制，一共可以转出几百种组合',
      'spinAi': '让 AI 帮我想',
      'ideasHeading': '灵感卡',
      'free.heading': '描述你的模型',
      'free.try': '填入托盘示例',
      'free.example': '做一个 60 × 40 × 16 mm 的桌面托盘，壁厚和底厚都是 4 mm。',
      'free.create': '按描述建模',
      'community.heading': '社区模型',
      'community.upload': '投稿说明',
      'community.notice': '模型投稿尚未开放。你可以在作品页预览社区模型，把模型保存到本机后再切片。',
      'community.back': '返回社区模型',
      'community.tray': '桌面托盘',
      'community.save3mf': '保存 3MF',
      'community.save': '保存 STL',
      'community.rotate': '旋转视角',
      'community.loading': '正在读取模型…',
      'community.offline': '已显示本机作品目录。',
      'community.failed': '暂时无法读取，请重试。',
      'community.retry': '重试',
      'community.empty': '暂无社区模型。',
      'community.noPreview': '此文件暂不支持预览，可保存原始 STL。',
      'ideasHint': '● 越多越难；时间和克数只是大概的数，最后看 Bambu Studio 的切片',
      'level': '难度',
      'minutes': '分钟',
      'grams': '克',
      'about': '约',
      'addToList': '放进清单',
      'showSteps': '看步骤',
      'hideSteps': '收起步骤',
      'boardHeading': '我的清单',
      'boardHint': '点一个阶段就能往后推；推到「完成」自动得一颗星',
      'boardPlaceholder': '想做什么？写一句，比如「会发光的恐龙」',
      'boardAdd': '加进清单',
      'boardEmpty': '清单还是空的。点上面任意一张灵感卡，或者转一次创意转盘。',
      'remove': '移除',
      'stage.idea': '想法',
      'stage.design': '建模',
      'stage.printing': '打印',
      'stage.done': '完成',
      'checkHeading': '打印前检查',
      'checkHint': '六项都打勾再点开始，能少很多返工',
      'checkReset': '全部清空',
      'check.plate': 'PEI 打印板装好了，板面干净、没有翘边和残胶',
      'check.filament': '耗材够这一件（面板上的克数只是估计，看切片为准）',
      'check.temperature': '温度和耗材选对了（P2S 最高：喷嘴 300℃、热床 110℃，PLA 一般喷嘴 220℃、热床 55-65℃）',
      'check.firstLayer': '首层看一眼：开始后就在旁边，确认有没有挤出来、有没有贴牢',
      'check.tools': '刮刀、剪钳、镊子放在手边，收尾不着急',
      'check.adult': '取模型、换耗材、开门的时候有大人在旁边',
      'safetyHeading': '安全四条',
      'safety1': '热床和喷嘴会烫。刚打完先等降温，别用手摸，也别用湿布擦。',
      'safety2': '机器动的时候不要把手伸进去，头发和宽松衣服离远一点。',
      'safety3': '取模型用刮刀贴着板面推，不要往上硬撬，会伤打印板。',
      'safety4': '房间通一点风。PLA 味道小，也不要一直贴着闻。',
      'foot': '这个面板只在你家局域网里读打印机状态，不会发送任何打印任务。',
      'refresh': '刷新',
      'loading': '正在打开小工坊…',
      'loadFailed': '没能读取清单',
      'retry': '再试一次',
      'savedFailed': '没保存成功，正在重新读取清单',
      'aiOpened': '已经把问题交给 AI，去新会话里接着聊',
      'aiCopied': '没找到对话入口，问题已经复制到剪贴板',
      'aiFailed': '没能打开对话，请手动复制一下提示词',
      'ideaSaved': '已经放进清单',
      'star': '⭐',
      'emptyIdea': '暂时没有灵感卡，点「刷新」再试一次',
      'doneTag': '已完成',
      'printerHeading': '打印机',
      'printerHint': '连上以后显示实时进度和温度。只读：面板不会发打印指令。',
      'printerHost': '打印机地址',
      'printerHostPh': '192.168.1.42',
      'printerSerial': '序列号',
      'printerSerialPh': '01S00C123456789',
      'printerCode': '访问码',
      'printerCodePh': '打印机屏幕上的访问码',
      'printerSave': '保存并连接',
      'printerReconnect': '重新连接',
      'printerCodeSaved': '已保存访问码，留空继续使用',
      'printerDiameter': '喷嘴直径',
      'printerDiameterUnknown': '等待打印机报告',
      'printerDisconnect': '断开',
      'printerEdit': '修改',
      'printerCancel': '取消',
      'printerInvalid': '地址、序列号、访问码三项都要填',
      'printerSetup': '在打印机屏幕上打开：设置 → 网络 → 局域网模式（LAN Only）。然后记下同一个页面里的 IP、序列号，和点「访问码」显示的 8 位码。新固件如果读不到状态，再把「开发者模式」也打开。',
      'printerWaiting': '还没收到推送。确认打印机开着局域网模式、地址和访问码没写错；如果一直不动，试试重启打印机。',
      'printerReports': '已收到',
      'printerReportsUnit': '条推送',
      'printerProgress': '进度',
      'printerRemaining': '还要',
      'printerMinute': '分钟',
      'printerNozzle': '喷嘴',
      'printerBed': '热床',
      'printerChamber': '腔温',
      'printerJob': '作品',
      'printerLayer': '层',
      'state.idle': '空闲',
      'state.prepare': '准备中',
      'state.running': '打印中',
      'state.pause': '已暂停',
      'state.finish': '打印完成',
      'state.failed': '打印失败',
      'state.unknown': '未知',
      'link.connected': '已连接',
      'link.connecting': '连接中',
      'link.retrying': '重连中',
      'link.idle': '待连接',
      'link.stopped': '已断开',
      'link.unconfigured': '未配置',
      'link.failed': '连接失败',
      'view3dHeading': '3D 视图',
      'view3dHint': '拖动旋转 · 滚轮缩放 · 灰框是 P2S 的 256 毫米打印范围',
      'view3dShape': '形状',
      'view3dLength': '长',
      'view3dWidth': '宽',
      'view3dHeight': '高',
      'view3dVolume': '体积',
      'view3dSolid': '实心约',
      'view3dFits': '装得下',
      'view3dOver': '超出打印范围',
      'view3dRange': '长、宽、高都必须在 4–256 mm 之间',
      'view3dAdd': '按这个尺寸加进清单',
      'view3dAsk': '让 AI 帮我建模',
      'view3dIso': '等轴',
      'view3dFront': '正面',
      'view3dTop': '俯视',
      'view3dReset': '重置视角',
      'view3dProgress': '进度示意（按百分比算的层高，不是真实模型）',
      'view3dEstimate': '体积和克数按外形算；克数按实心 PLA 估算，真实用量一定更少，以切片为准。',
      'shape.box': '方块',
      'shape.cylinder': '圆柱',
      'shape.sphere': '球',
      'shape.cone': '圆锥',
      'shape.ring': '圆环',
      'shape.keychain': '姓名牌',
      'shape.magnet': '表情冰箱贴',
      'shape.pot': '排水花盆',
      'shape.turtle-bank': '乌龟存钱罐',
      'shape.maze': '滚珠迷宫',
      'shape.spinner': '齿轮陀螺',
      'shape.dragon': '关节龙',
      'shape.stamp': '镜像印章',
      'shape.pencil-castle': '城堡笔筒',
      'shape.lamp': '小屋灯罩',
      'flowHeading': '做一件作品的五步',
      'flow1': '找灵感',
      'flow2': '量尺寸',
      'flow3': '排好队',
      'flow4': '开打',
      'flow5': '收星星',
      'flow1.hint': '点一张灵感卡，或者转一次转盘',
      'flow2.hint': '拖一拖，看它能不能装进 256 毫米的空间',
      'flow3.hint': '排好顺序，六项检查打勾',
      'flow4.hint': '连上打印机，盯着它打完',
      'flow5.hint': '打完了就收一颗星',
      'nowDoing': '现在在做',
      'nothingActive': '还没选作品——去第一步挑一个，或者直接在清单里写一句',
      'activeBadge': '在做',
      'activate': '做这个',
      'view3dApply': '用这个尺寸',
      'sizeSaved': '尺寸记下了，可以去第三步排队',
      'doneHeading': '完成的作品',
      'doneEmpty': '还没有完成的作品。打完一件，在清单里点「完成」，这里就会记下来。',
      'doneAgain': '再挑一个',
      'starsBig': '颗',
      'flowAllDone': '五步都走完了，厉害！',
      'page.overview': '总览',
      'page.ideas': '灵感',
      'page.design': '设计',
      'page.projects': '作品',
      'page.printer': '打印机',
      'nav.label': '工坊页面',
      'overview.heading': '总览',
      'overview.nowHeading': '现在在做',
      'overview.noActive': '还没选作品。去「灵感」挑一个，或者直接写一件。',
      'overview.nextHeading': '下一步',
      'overview.next': '去',
      'overview.stats': '工坊数据',
      'overview.stars': '星星',
      'overview.projects': '作品',
      'overview.done': '已完成',
      'overview.printing': '打印中',
      'overview.recent': '最近完成',
      'overview.recentEmpty': '还没有完成的作品。',
      'overview.goDesign': '去量尺寸',
      'overview.goQueue': '去排队',
      'overview.device': '设备',
      'overview.noPrinter': '打印机未连接',
      'overview.connect': '去连接',
      'overview.size': '尺寸',
      'overview.noSize': '还没量尺寸',
      'ideas.filter': '难度',
      'ideas.all': '全部',
      'design.console': '设计台',
      'design.viewport': '视口',
      'design.scale': '比例 1:1',
      'design.target': '目标',
      'design.current': '当前',
      'projects.count': '件',
      'projects.board': '清单',
      'printer.console': '设备控制台',
      'printer.online': '在线',
      'printer.offline': '离线',
      'printer.ring': '进度',
      'printer.layer': '层',
      'printer.noJob': '当前没有打印任务',
      'printer.signal': '信号',
      'printer.updated': '更新于',
      'printer.source': '局域网 MQTT · 只读',
      'pet.name': '跳跳',
      'pet.dancing': '跟着打印的节奏在抖',
      'pet.paused': '睡着了（打印被暂停）',
      'pet.idle': '等你一起玩',
      'pet.tap': '戳一下',
      'pet.done': '打完啦，庆祝一下',
      'pet.dizzy': '担心地看着打印机',
      'pet.enlarge': '放大',
      'pet.shrink': '缩小',
      'pet.rhythm': '节奏',
      'speed.silent': '静音',
      'speed.standard': '标准',
      'speed.sport': '运动',
      'speed.ludicrous': '狂飙',
      'pet.hint': '抖动的强度来自打印机的状态推送：在打印才抖，进度走得越快抖得越厉害。这不是加速度计。',
      'startThis': '开始做这个',
      'aiModel': '让 AI 帮我建模',
      'aiThinking': 'AI 正在拆解这个想法…',
      'aiBuilding': '正在拼装模型…',
      'aiDone': 'AI 设计好了',
      'aiLocal': '本地拼装',
      'aiByModel': 'AI 生成',
      'aiAgain': '让 AI 再改一版',
      'aiManual': '改成手动尺寸',
      'aiPalette': '颜色',
      'aiSelectedPart': '选中的零件',
      'aiMaterial': '材料',
      'aiMaterialNote': '家里没有这种材料就选 PLA，最常用也最好打。',
      'aiDownload': '下载 3MF',
      'downloadStl': '下载 STL',
      'meshUnavailable': '无法导出此几何体。请重新建模或调整尺寸。',
      'meshLoading': '正在校验几何体…',
      'partCut': '挖空',
      'aiSave': '把这版存进清单',
      'aiSaved': '已经存进清单',
      'aiPrintHint': '在 Bambu Studio 导入模型，确认打印机和喷嘴预设后切片。',
      'aiParts': '零件',
      'aiFailed': 'AI 没接上，先用本地拼装了一版',
      'aiKeywords': '关键词',
      'aiAdjustPlaceholder': '告诉 AI 怎么改，比如"大一点""加个洞""改成蓝色"',
      'aiAdjustSend': '修改',
      'aiAdjusting': '正在修改…',
      'aiAdjustDone': '已按你的要求修改',
      'aiAdjustError': '修改失败',
      'design.fromIdea': '来自灵感卡',
      'design.ideaHint': '量尺寸时会带入这张卡的推荐尺寸。',
      'view3dExpand': '放大',
      'view3dShrink': '缩小'
    }

    var EN = {
      'menu': 'Dream foundry',
      'title': '3D dream foundry',
      'sub': '256 × 256 × 256 mm · 0.4 mm nozzle · PLA',
      'stars': 'stars',
      'spin': 'Spin again',
      'spinHeading': 'Idea spinner',
      'spinHint': 'Subject + job + limit; hundreds of combinations',
      'spinAi': 'Let the AI think with me',
      'ideasHeading': 'Idea cards',
      'free.heading': 'Describe your model',
      'free.try': 'Use tray example',
      'free.example': 'A 60 × 40 × 16 mm desk tray with 4 mm walls and base.',
      'free.create': 'Build from description',
      'community.heading': 'Community models',
      'community.upload': 'Model submissions',
      'community.notice': 'Submissions are not open yet. Preview community models here and save a model to slice locally.',
      'community.back': 'Back to community models',
      'community.tray': 'Desk tray',
      'community.save3mf': 'Save 3MF',
      'community.save': 'Save STL',
      'community.rotate': 'Rotate view',
      'community.loading': 'Loading model…',
      'community.offline': 'Showing the local catalogue.',
      'community.failed': 'Could not load. Please retry.',
      'community.retry': 'Retry',
      'community.empty': 'No community models yet.',
      'community.noPreview': 'Preview unavailable. You can save the original STL.',
      'ideasHint': 'More dots means harder; time and grams are rough guesses, the slicer decides',
      'level': 'Level',
      'minutes': 'min',
      'grams': 'g',
      'about': 'about',
      'addToList': 'Add to my list',
      'showSteps': 'Show steps',
      'hideSteps': 'Hide steps',
      'boardHeading': 'My list',
      'boardHint': 'Click a stage to move it forward; reaching Done earns a star',
      'boardPlaceholder': 'What do you want to make? e.g. a glowing dinosaur',
      'boardAdd': 'Add',
      'boardEmpty': 'Nothing here yet. Pick an idea card above, or spin the wheel.',
      'remove': 'Remove',
      'stage.idea': 'Idea',
      'stage.design': 'Model',
      'stage.printing': 'Print',
      'stage.done': 'Done',
      'checkHeading': 'Before you print',
      'checkHint': 'Tick all six before pressing start',
      'checkReset': 'Clear all',
      'check.plate': 'The PEI plate is in, clean, and not warped',
      'check.filament': 'Enough filament for this part (the grams are a guess; check the slicer)',
      'check.temperature': 'The material and temperatures match (P2S limits: 300℃ nozzle, 110℃ bed; PLA usually 220℃ / 55-65℃)',
      'check.firstLayer': 'Watch the first layer: stay nearby and check it sticks',
      'check.tools': 'Scraper, clippers and tweezers are within reach',
      'check.adult': 'A grown-up is around to remove the print or change filament',
      'safetyHeading': 'Four safety rules',
      'safety1': 'The bed and nozzle are hot. Let them cool before touching anything.',
      'safety2': 'Keep hands, hair and loose sleeves out while the machine moves.',
      'safety3': 'Push the scraper flat under the print; never pry the plate up.',
      'safety4': 'Ventilate the room. PLA smells mild, but do not sit and sniff it.',
      'foot': 'This panel only reads the printer on your own network. It never sends a print command.',
      'refresh': 'Refresh',
      'loading': 'Opening the workshop…',
      'loadFailed': 'Could not read the board',
      'retry': 'Try again',
      'savedFailed': 'The save failed; reloading the board',
      'aiOpened': 'Handed to the AI: continue in the new chat',
      'aiCopied': 'No chat entry point found; the prompt is on your clipboard',
      'aiFailed': 'Could not open a chat; copy the prompt by hand',
      'ideaSaved': 'Added to your list',
      'star': '⭐',
      'emptyIdea': 'No idea cards yet; press Refresh',
      'doneTag': 'Finished',
      'printerHeading': 'Printer',
      'printerHint': 'Live progress and temperatures once connected. Read-only: the panel never sends a print command.',
      'printerHost': 'Printer address',
      'printerHostPh': '192.168.1.42',
      'printerSerial': 'Serial number',
      'printerSerialPh': '01S00C123456789',
      'printerCode': 'Access code',
      'printerCodePh': 'The code shown on the printer screen',
      'printerSave': 'Save and connect',
      'printerReconnect': 'Reconnect',
      'printerDiameterUnknown': 'Awaiting printer report',
      'printerDiameter': 'Nozzle diameter',
      'printerCodeSaved': 'Saved access code will be reused if left blank',
      'printerDisconnect': 'Disconnect',
      'printerEdit': 'Edit',
      'printerCancel': 'Cancel',
      'printerInvalid': 'Address, serial number and access code are all required',
      'printerSetup': 'On the printer screen open Settings → Network → LAN Only mode, then note the IP, the serial number, and the access code on the same page. If no status arrives, also enable Developer mode.',
      'printerWaiting': 'No reports yet. Check LAN mode, the address and the access code; if it stays silent, restart the printer.',
      'printerReports': 'Reports received',
      'printerReportsUnit': '',
      'printerProgress': 'Progress',
      'printerRemaining': 'about',
      'printerMinute': 'min left',
      'printerNozzle': 'Nozzle',
      'printerBed': 'Bed',
      'printerChamber': 'Chamber',
      'printerJob': 'Job',
      'printerLayer': 'Layer',
      'state.idle': 'Idle',
      'state.prepare': 'Preparing',
      'state.running': 'Printing',
      'state.pause': 'Paused',
      'state.finish': 'Finished',
      'state.failed': 'Failed',
      'state.unknown': 'Unknown',
      'link.connected': 'Connected',
      'link.connecting': 'Connecting',
      'link.retrying': 'Reconnecting',
      'link.idle': 'Idle',
      'link.stopped': 'Disconnected',
      'link.unconfigured': 'Not configured',
      'link.failed': 'Failed',
      'view3dHeading': '3D view',
      'view3dHint': 'Drag to rotate · scroll to zoom · the grey box is the 256 mm build volume',
      'view3dShape': 'Shape',
      'view3dLength': 'Length',
      'view3dWidth': 'Width',
      'view3dHeight': 'Height',
      'view3dVolume': 'Volume',
      'view3dSolid': 'solid',
      'view3dFits': 'Fits',
      'view3dOver': 'Larger than the printer',
      'view3dRange': 'Length, width and height must each be between 4 and 256 mm',
      'view3dAdd': 'Add this size to my list',
      'view3dAsk': 'Let the AI model it',
      'view3dIso': 'Iso',
      'view3dFront': 'Front',
      'view3dTop': 'Top',
      'view3dReset': 'Reset view',
      'view3dProgress': 'Progress sketch (layer height from the percentage, not the real model)',
      'view3dEstimate': 'Volume and grams come from the outline; grams assume solid PLA, so the real print uses less. The slicer decides.',
      'shape.box': 'Box',
      'shape.cylinder': 'Cylinder',
      'shape.sphere': 'Sphere',
      'shape.cone': 'Cone',
      'shape.ring': 'Ring',
      'shape.keychain': 'keychain',
      'shape.magnet': 'magnet',
      'shape.pot': 'pot',
      'shape.turtle-bank': 'turtle-bank',
      'shape.maze': 'maze',
      'shape.spinner': 'spinner',
      'shape.dragon': 'dragon',
      'shape.stamp': 'stamp',
      'shape.pencil-castle': 'pencil-castle',
      'shape.lamp': 'lamp',
      'flowHeading': 'Five steps to a finished print',
      'flow1': 'Ideas',
      'flow2': 'Sizing',
      'flow3': 'Queue up',
      'flow4': 'Print',
      'flow5': 'Stars',
      'flow1.hint': 'Pick an idea card, or spin the wheel',
      'flow2.hint': 'Drag it around and check it fits the 256 mm space',
      'flow3.hint': 'Put them in order and tick the six checks',
      'flow4.hint': 'Connect the printer and watch it finish',
      'flow5.hint': 'A finished print earns a star',
      'nowDoing': 'Working on',
      'nothingActive': 'Nothing picked yet — choose one in step 1, or type one into the list',
      'activeBadge': 'active',
      'activate': 'Work on this',
      'view3dApply': 'Use this size',
      'sizeSaved': 'Size saved — step 3 is ready',
      'doneHeading': 'Finished prints',
      'doneEmpty': 'Nothing finished yet. When a print is done, mark it Done in the list and it lands here.',
      'doneAgain': 'Pick another',
      'starsBig': '',
      'flowAllDone': 'All five steps done. Nice work!',
      'page.overview': 'Overview',
      'page.ideas': 'Ideas',
      'page.design': 'Design',
      'page.projects': 'Projects',
      'page.printer': 'Printer',
      'nav.label': 'Workshop pages',
      'overview.heading': 'Overview',
      'overview.nowHeading': 'In progress',
      'overview.noActive': 'Nothing picked yet. Choose one in Ideas, or type one in.',
      'overview.nextHeading': 'Next step',
      'overview.next': 'Go to',
      'overview.stats': 'Workshop data',
      'overview.stars': 'Stars',
      'overview.projects': 'Projects',
      'overview.done': 'Finished',
      'overview.printing': 'Printing',
      'overview.recent': 'Recently finished',
      'overview.recentEmpty': 'Nothing finished yet.',
      'overview.goDesign': 'Size it',
      'overview.goQueue': 'Queue it',
      'overview.device': 'Device',
      'overview.noPrinter': 'Printer not connected',
      'overview.connect': 'Connect',
      'overview.size': 'Size',
      'overview.noSize': 'No size yet',
      'ideas.filter': 'Level',
      'ideas.all': 'All',
      'design.console': 'Design desk',
      'design.viewport': 'Viewport',
      'design.scale': 'scale 1:1',
      'design.target': 'target',
      'design.current': 'now',
      'projects.count': 'items',
      'projects.board': 'Board',
      'printer.console': 'Device console',
      'printer.online': 'online',
      'printer.offline': 'offline',
      'printer.ring': 'progress',
      'printer.layer': 'layer',
      'printer.noJob': 'No job right now',
      'printer.signal': 'signal',
      'printer.updated': 'updated',
      'printer.source': 'LAN MQTT · read-only',
      'pet.name': 'Jumpy',
      'pet.dancing': 'Dancing to the print',
      'pet.paused': 'Asleep (print paused)',
      'pet.idle': 'Ready to play',
      'pet.tap': 'Poke me',
      'pet.done': 'Finished — celebrating',
      'pet.dizzy': 'The printer reported an error',
      'pet.enlarge': 'Bigger',
      'pet.shrink': 'Smaller',
      'pet.rhythm': 'Rhythm',
      'speed.silent': 'Silent',
      'speed.standard': 'Standard',
      'speed.sport': 'Sport',
      'speed.ludicrous': 'Ludicrous',
      'pet.hint': 'The shake comes from the printer\'s own status reports: it dances only while a job runs, and harder when progress moves faster. No accelerometer involved.',
      'startThis': 'Start this one',
      'aiModel': 'Let the AI model it',
      'aiThinking': 'The AI is breaking down your idea…',
      'aiBuilding': 'Assembling the model…',
      'aiDone': 'The AI is done',
      'aiLocal': 'built locally',
      'aiByModel': 'AI generated',
      'aiAgain': 'Ask the AI for another take',
      'aiManual': 'Back to manual sizing',
      'aiPalette': 'Colour',
      'aiSelectedPart': 'Selected part',
      'aiMaterial': 'Material',
      'aiMaterialNote': 'If you do not have the material, pick PLA: the most common and the easiest to print.',
      'aiDownload': 'Download 3MF',
      'downloadStl': 'Download STL',
      'meshUnavailable': 'This solid could not be exported. Generate it again or adjust the dimensions.',
      'meshLoading': 'Validating geometry…',
      'partCut': 'Cut',
      'aiSave': 'Keep this version',
      'aiSaved': 'Saved to the board',
      'aiPrintHint': 'Import the model into Bambu Studio and check the printer and nozzle preset before slicing.',
      'aiParts': 'Parts',
      'aiFailed': 'The AI did not answer, so a local assembly was built',
      'aiKeywords': 'keywords',
      'aiAdjustPlaceholder': 'Tell the AI what to change, e.g. "bigger", "add a hole", "make it blue"',
      'aiAdjustSend': 'Adjust',
      'aiAdjusting': 'Adjusting…',
      'aiAdjustDone': 'Adjusted as requested',
      'aiAdjustError': 'Adjustment failed',
      'design.fromIdea': 'From the idea card',
      'design.ideaHint': 'The card’s suggested dimensions are used as the starting point for measuring.',
      'view3dExpand': 'Expand',
      'view3dShrink': 'Shrink'
    }

    var STAGES = ['idea', 'design', 'printing', 'done']
    var CHECK_KEYS = ['plate', 'filament', 'temperature', 'firstLayer', 'tools', 'adult']

    // ── locale ────────────────────────────────────────────────────────────
    var boundT = null
    var activeLang = 'zh'

    function detectLang(locale) {
      try {
        var snapshot = locale && typeof locale.getLocale === 'function' ? locale.getLocale() : null
        var active = snapshot && typeof snapshot.active === 'string' ? snapshot.active.toLowerCase() : ''
        return active.indexOf('zh') === 0 ? 'zh' : 'en'
      } catch (error) {
        return 'zh'
      }
    }

    function T(key) {
      if (boundT) {
        try {
          var value = boundT(key)
          if (typeof value === 'string' && value !== '' && value !== key) return value
        } catch (error) {
          // A missing dictionary key falls back to the shipped copy below.
        }
      }
      return ZH[key] || key
    }

    function L() {
      return activeLang === 'en' ? 'en' : 'zh'
    }

    // ── data ──────────────────────────────────────────────────────────────
    function newId(prefix) {
      return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
    }

    function blankState() {
      return { version: 1, stars: 0, projects: [], checks: {}, updatedAt: null }
    }

    // A missing route answers with a plain-text body, so parse defensively and
    // report the status instead of a JSON syntax error.
    function readJson(response) {
      return response.text().then(function (text) {
        var body = null
        try {
          body = text === '' ? null : JSON.parse(text)
        } catch (error) {
          body = null
        }
        if (!response.ok) {
          var detail = body && body.error && body.error.message
            ? body.error.message
            : 'HTTP ' + response.status + (text === '' ? '' : ' ' + text.slice(0, 60))
          throw new Error(detail)
        }
        if (body === null) throw new Error('面板接口返回的不是 JSON（HTTP ' + response.status + '）')
        return body
      })
    }

    function useWorkshop() {
      var [status, setStatus] = useState('loading')
      var [state, setState] = useState(null)
      var [ideas, setIdeas] = useState(null)
      var [problem, setProblem] = useState('')
      var [notice, setNotice] = useState('')
      var stateRef = useRef(null)
      var queue = useRef(Promise.resolve())

      var adopt = function (next) {
        stateRef.current = next
        setState(next)
      }

      var load = function () {
        setStatus('loading')
        setProblem('')
        return Promise.all([
          fetch(STATE_API, { credentials: 'same-origin', cache: 'no-store' }).then(readJson),
          fetch(IDEAS_API, { credentials: 'same-origin', cache: 'no-store' }).then(readJson)
        ]).then(function (results) {
          adopt(results[0].state || blankState())
          setIdeas(results[1] && Array.isArray(results[1].cards) ? results[1] : { cards: [], spins: null })
          setStatus('ready')
        }).catch(function (error) {
          setProblem(error && error.message ? error.message : String(error))
          setStatus('error')
        })
      }

      useEffect(function () {
        load()
      }, [])

      // Saves run one after another so a fast click on two stages cannot land out of order.
      var persist = function (next) {
        queue.current = queue.current.then(function () {
          return fetch(STATE_API, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ state: next })
          }).then(readJson).then(function (body) {
            if (body && body.state && stateRef.current === next) adopt(body.state)
            setStatus('ready')
            setProblem('')
          })
        }).catch(function () {
          setStatus('error')
          setProblem(T('savedFailed'))
          // Keep newer local edits while their queued save is still pending.
          if (stateRef.current === next) void load()
        })
        return queue.current
      }

      /**
       * Apply one change against the freshest board, show it immediately, then save.
       * @param mutate function returning the fields to replace.
       */
      var commit = function (mutate) {
        var current = stateRef.current
        if (!current) return
        var patch = mutate(current) || {}
        var next = Object.assign({}, current, patch)
        adopt(next)
        void persist(next)
      }

      var flash = function (message) {
        setNotice(message)
        window.setTimeout(function () {
          setNotice(function (current) { return current === message ? '' : current })
        }, 2600)
      }

      return { status: status, state: state, ideas: ideas, problem: problem, notice: notice, load: load, commit: commit, flash: flash }
    }

    // ── printer link ───────────────────────────────────────────────────────
    var PRINTER_API = '/api/magic-house/printer'
    var DESIGN_API = '/api/magic-house/design'
    var GEOMETRY_API = '/api/magic-house/geometry'
    var ADJUST_API = '/api/magic-house/adjust'

    function useGeometry(parts) {
      var key = parts === null ? null : JSON.stringify({ parts: parts.map(function (part) {
        return { shape: part.shape, label: part.label, holeDiameter: part.holeDiameter, cornerRadius: part.cornerRadius, operation: part.operation, w: part.w, d: part.d, h: part.h,
          x: part.x, y: part.y, z: part.z }
      }) })
      var [result, setResult] = useState(null)
      useEffect(function () {
        if (key === null) return
        var current = true
        var controller = typeof AbortController === 'function' ? new AbortController() : null
        fetch(GEOMETRY_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: key,
          signal: controller ? controller.signal : undefined
        }).then(readJson).then(function (mesh) {
          if (!Array.isArray(mesh.vertices) || !Array.isArray(mesh.indices) || !mesh.indices.length
            || !Array.isArray(mesh.surfaces) || !mesh.bounds || typeof mesh.volume !== 'number') {
            throw new Error('invalid-mesh')
          }
          if (current) setResult({ key: key, mesh: mesh, error: false })
        }).catch(function () {
          if (current) setResult({ key: key, mesh: null, error: true })
        })
        return function () {
          current = false
          if (controller) controller.abort()
        }
      }, [key])
      return key !== null && result && result.key === key ? result : { mesh: null, error: false }
    }
    var PALETTE = ['#E07B39', '#F2C14E', '#4FB06D', '#3DDBC4', '#4D6BFE', '#B57BFF', '#FF6F91', '#E8EAED']
    var MATERIALS = ['PLA', 'PETG', 'TPU', 'ABS']

    /** Poll the Host's read-only printer snapshot while the panel is open. */
    function usePrinter() {
      var [view, setView] = useState(null)
      var [problem, setProblem] = useState('')
      var [busy, setBusy] = useState(false)
      var live = useRef(true)

      var poll = function () {
        return fetch(PRINTER_API, { credentials: 'same-origin', cache: 'no-store' })
          .then(readJson)
          .then(function (body) {
            if (!live.current) return
            setView(body)
            setProblem('')
          })
          .catch(function (error) {
            if (live.current) setProblem(error && error.message ? error.message : String(error))
          })
      }

      useEffect(function () {
        live.current = true
        void poll()
        var timer = setInterval(function () { void poll() }, 2000)
        return function () {
          live.current = false
          clearInterval(timer)
        }
      }, [])

      var post = function (body) {
        setBusy(true)
        return fetch(PRINTER_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body)
        }).then(readJson).then(function (next) {
          if (!live.current) return false
          setView(next)
          setProblem('')
          return true
        }).catch(function (error) {
          if (live.current) setProblem(error && error.message ? error.message : String(error))
          return false
        }).finally(function () {
          if (live.current) setBusy(false)
        })
      }

      return { view: view, problem: problem, busy: busy, poll: poll, post: post }
    }

    // ── AI handoff ────────────────────────────────────────────────────────
    function cardText(card) {
      var lang = L()
      var text = card && card[lang] ? card[lang] : card && card.zh
      return text || { title: '', tag: '', steps: [], ai: '' }
    }

    function cardPrompt(card) {
      var text = cardText(card)
      var steps = Array.isArray(text.steps) ? text.steps : []
      if (L() === 'en') {
        return [
          'I print on a Bambu Lab P2S at home (256 x 256 x 256 mm build volume, 0.4 mm nozzle, usually PLA).',
          'I want to make: ' + text.title + '. ' + text.tag,
          'The workshop steps I have: ' + steps.map(function (step, index) { return (index + 1) + '. ' + step }).join(' '),
          text.ai || '',
          'Explain it so a child can follow, then walk me through it in Bambu Studio step by step. Ask me two questions first.'
        ].join('\n')
      }
      return [
        '我在家玩 Bambu Lab P2S 打印机（打印范围 256 × 256 × 256 毫米，标配 0.4 毫米喷嘴，常用 PLA）。',
        '我想做这个：' + text.title + '。' + text.tag,
        '小工坊里的步骤是：' + steps.map(function (step, index) { return (index + 1) + '. ' + step }).join(' '),
        text.ai || '',
        '请先用小朋友能听懂的话讲，再一步一步告诉我在 Bambu Studio 里怎么做。先问我两个问题。'
      ].join('\n')
    }

    function spinPrompt(spin) {
      if (!spin) return ''
      if (L() === 'en') {
        return [
          'I print on a Bambu Lab P2S at home (256 x 256 x 256 mm, 0.4 mm nozzle, usually PLA).',
          'I spun an idea wheel and got: subject "' + spin.subject + '", it must "' + spin.verb + '", with the limit "' + spin.twist + '".',
          'Invent three small things a child could print that fit all three, then question me about the best one and plan how to model it in Bambu Studio.',
          'Keep every option printable without supports if possible, and say the rough size and filament weight.'
        ].join('\n')
      }
      return [
        '我在家玩 Bambu Lab P2S 打印机（打印范围 256 × 256 × 256 毫米，标配 0.4 毫米喷嘴，常用 PLA）。',
        '我转了一次创意转盘，抽到：主题「' + spin.subject + '」，必须「' + spin.verb + '」，限制是「' + spin.twist + '」。',
        '帮我想三个小小的、我能自己参与做的作品，三个条件都要满足。然后问我几个问题，挑一个我们一起定方案，告诉我 Bambu Studio 里怎么画。',
        '尽量不用支撑就能打，并说出大概尺寸和用多少克料。'
      ].join('\n')
    }

    var host = { ctx: null }

    /**
     * Hand a prompt to a fresh conversation; fall back to the clipboard so the
     * child still gets the text when the session service is unavailable.
     * @param prompt full prompt text.
     * @returns 'opened' | 'copied' | 'failed'
     */
    function openChat(prompt) {
      try {
        var ctx = host.ctx
        var uiWorkspace = ctx && typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : null
        if (uiWorkspace && typeof uiWorkspace.startSession === 'function') {
          uiWorkspace.startSession(undefined, { prompt: prompt, whenDraftExists: 'append' })
          return 'opened'
        }
      } catch (error) {
        console.warn('[magic-house] startSession failed', error)
      }
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          void navigator.clipboard.writeText(prompt)
          return 'copied'
        }
      } catch (error) {
        console.warn('[magic-house] clipboard failed', error)
      }
      return 'failed'
    }

    // ── small building blocks ─────────────────────────────────────────────
    function Button(props) {
      var variant = props.variant || 'outline'
      return h('button', {
        type: 'button',
        className: 'mh-btn',
        'data-variant': variant,
        disabled: props.disabled === true,
        onClick: props.onClick,
        title: props.title || undefined,
        'aria-label': props.label || undefined,
        style: props.style
      }, props.children)
    }

    var PAGES = ['overview', 'ideas', 'design', 'projects', 'printer']
    var PAGE_STORE = 'mh-page'

    /** Remember the last page so reopening the panel lands where the child left off. */
    function storedPage() {
      try {
        var value = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(PAGE_STORE) : null
        return PAGES.indexOf(value) >= 0 ? value : 'overview'
      } catch (error) {
        return 'overview'
      }
    }

    function rememberPage(page) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(PAGE_STORE, page)
      } catch (error) {
        // A blocked storage keeps the page for this render only.
      }
    }

    function sizeLabel(size) {
      if (!size || typeof size.w !== 'number') return ''
      return T('shape.' + size.shape) + ' ' + size.w + '×' + size.d + '×' + size.h + ' mm'
    }

    var NAV_ICON_PATHS = {
      overview: ['M20.5 15.5a9 9 0 1 0-17 0', 'M12 12.5l4.2-4.2', 'M12 12.5a1.1 1.1 0 1 0 0-.01'],
      ideas: ['M9.5 18h5', 'M10.5 21h3', 'M12 3a6 6 0 0 0-3.4 10.9V16h6.8v-2.1A6 6 0 0 0 12 3z'],
      design: ['M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z', 'M3.3 7 12 12l8.7-5', 'M12 22V12'],
      projects: ['M4 6.5h16', 'M4 12h16', 'M4 17.5h9'],
      printer: ['M7.5 8V4.5h9V8', 'M5 8h14a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z', 'M7.5 17.5V21h9v-3.5']
    }

    function NavIcon(props) {
      var paths = NAV_ICON_PATHS[props.name] || []
      return h('svg', {
        className: 'mh-navIcon',
        width: 15,
        height: 15,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true
      }, paths.map(function (d, index) { return h('path', { key: index, d: d }) }))
    }

    /** Page tabs: one task per page, the current one lit. */
    function Nav(props) {
      return h('nav', { className: 'mh-nav', role: 'tablist', 'aria-label': T('nav.label'), 'data-testid': 'mh-nav' },
        PAGES.map(function (page) {
          var active = props.page === page
          return h('button', {
            key: page,
            type: 'button',
            role: 'tab',
            className: 'mh-tab',
            'aria-selected': active,
            'data-state': active ? 'active' : props.done[page] ? 'done' : 'idle',
            onClick: function () { props.onNavigate(page) }
          },
          h('span', { className: 'mh-tabNo' }, String(PAGES.indexOf(page) + 1)),
          h(NavIcon, { name: page }),
          h('span', { className: 'mh-tabLabel' }, T('page.' + page)),
          props.done[page] ? h('span', { className: 'mh-tabTick', 'aria-hidden': true }, '✓') : null)
        }))
    }

    function Kicker(props) {
      return h('span', { className: 'mh-kicker' }, props.children)
    }

    /** A number with its unit, always on the monospace step. */
    function Metric(props) {
      return h('div', { className: 'mh-metric' },
        h('span', { className: 'mh-metricLabel' }, props.label),
        h('span', { className: 'mh-metricValue' },
          h('span', { className: 'mh-num' }, props.value),
          props.unit ? h('span', { className: 'mh-metricUnit' }, props.unit) : null))
    }

    /** Radial progress, painted as a conic gradient so it needs no animation frame. */
    function Ring(props) {
      var value = Math.max(0, Math.min(100, Math.round(props.value || 0)))
      var degrees = value * 3.6
      return h('div', {
        className: 'mh-ring',
        style: { background: 'conic-gradient(var(--mh-accent) ' + degrees + 'deg, rgba(122,132,148,0.22) ' + degrees + 'deg)' },
        role: 'img',
        'aria-label': (props.label || '') + ' ' + value + '%'
      }, h('div', { className: 'mh-ringInner' },
        h('span', { className: 'mh-ringValue' },
          h('span', { className: 'mh-num' }, String(value)),
          h('span', { className: 'mh-ringPct' }, '%')),
        props.caption ? h('span', { className: 'mh-ringCaption' }, props.caption) : null))
    }

    /** One temperature with a target tick on the scale. */
    function TempBar(props) {
      var value = typeof props.value === 'number' ? props.value : 0
      var target = typeof props.target === 'number' ? props.target : null
      var max = Math.max(300, value, target === null ? 0 : target)
      return h('div', { className: 'mh-temp' },
        h('div', { className: 'mh-tempHead' },
          h(Kicker, null, props.label),
          h('span', { className: 'mh-tempValue' },
            h('span', { className: 'mh-num' }, value < 100 ? value.toFixed(1) : String(Math.round(value))),
            h('span', { className: 'mh-tempUnit' }, '℃'))),
        h('div', { className: 'mh-tempTrack' },
          h('div', { className: 'mh-tempFill', style: { width: Math.min(100, (value / max) * 100) + '%' } }),
          target !== null
            ? h('div', { className: 'mh-tempTarget', style: { left: Math.min(100, (target / max) * 100) + '%' } })
            : null))
    }

    function StageButtons(props) {
      return h('div', { className: 'mh-stages', role: 'group', 'aria-label': T('boardHeading') },
        STAGES.map(function (stage) {
          return h('button', {
            key: stage,
            type: 'button',
            className: 'mh-stage',
            'aria-pressed': props.status === stage,
            onClick: function () { props.onSelect(stage) }
          }, T('stage.' + stage))
        }))
    }

    function IdeaCard(props) {
      var card = props.card
      var text = cardText(card)
      var [open, setOpen] = useState(false)
      var dots = ''
      for (var i = 0; i < 3; i += 1) dots += i < card.level ? '●' : '○'
      return h('article', { className: 'mh-card mh-idea' },
        h('div', { className: 'mh-ideaTitle' },
          h('span', { className: 'mh-emoji', 'aria-hidden': true }, card.emoji),
          h('span', null, text.title)),
        h('p', { className: 'mh-tag' }, text.tag),
        h('div', { className: 'mh-meta' },
          h('span', { title: T('level'), className: 'mh-level' }, dots),
          h('span', null, '⏱ ' + card.minutes + ' ' + T('minutes')),
          h('span', null, '🧵 ' + T('about') + ' ' + card.grams + ' ' + T('grams'))),
        h('div', { className: 'mh-cardActions' },
          h(Button, {
            variant: 'primary',
            onClick: function () { props.onAdd(card) }
          }, T('startThis')),
          h(Button, {
            onClick: function () { setOpen(function (value) { return !value }) },
            'aria-expanded': open
          }, open ? T('hideSteps') : T('showSteps')),
          h(Button, {
            onClick: function () { props.onModel(card) }
          }, T('aiModel'))),
        open ? h('ol', { className: 'mh-steps' }, (text.steps || []).map(function (step, index) {
          return h('li', { key: index }, step)
        })) : null)
    }

    function SpinCard(props) {
      var spin = props.spin
      var words = spin
        ? [[spin.subject, '主题'], [spin.verb, '功能'], [spin.twist, '限制']]
        : []
      return h('div', { className: 'mh-card mh-spin' },
        h('div', { className: 'mh-spinTop' },
          h('h2', { className: 'mh-h2' }, T('spinHeading')),
          h('div', { className: 'mh-spinActions' },
            h(Button, { onClick: props.onSpin }, T('spin')),
            h(Button, { variant: 'primary', disabled: !spin, onClick: props.onAsk }, T('aiModel')))),
        h('p', { className: 'mh-hint' }, T('spinHint')),
        h('div', { className: 'mh-chips' },
          words.map(function (pair, index) {
            return h('span', { key: index, className: 'mh-chip', 'data-part': index }, pair[0])
          })))
    }

    function BoardCard(props) {
      var state = props.state
      var [draft, setDraft] = useState('')
      var projects = Array.isArray(state.projects) ? state.projects : []
      var activeId = state.activeId || null

      var submit = function (event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        var title = draft.trim()
        if (title === '') return
        props.onAdd({ title: title })
        setDraft('')
      }

      return h('div', { className: 'mh-card' },
        h('form', { className: 'mh-addRow', onSubmit: submit },
          h('input', {
            className: 'mh-input',
            type: 'text',
            value: draft,
            maxLength: 120,
            placeholder: T('boardPlaceholder'),
            'aria-label': T('boardPlaceholder'),
            onChange: function (event) { setDraft(event.target.value) }
          }),
          h(Button, { variant: 'primary', onClick: submit, disabled: draft.trim() === '' }, T('boardAdd'))),
        projects.length === 0
          ? h('p', { className: 'mh-hint mh-empty' }, T('boardEmpty'))
          : h('ul', { className: 'mh-rows' }, projects.slice().reverse().map(function (project) {
            var isActive = project.id === activeId
            var detail = [sizeLabel(project.size), project.note].filter(Boolean).join(' · ')
            return h('li', {
              key: project.id,
              className: isActive ? 'mh-row mh-rowActive' : 'mh-row',
              'data-stage': project.status,
              'data-active': isActive ? 'true' : 'false'
            },
            h('span', { className: 'mh-emoji', 'aria-hidden': true }, project.emoji || '🧩'),
            h('span', { className: 'mh-rowMain' },
              h('span', { className: 'mh-rowTitle' },
                project.title,
                isActive ? h('span', { className: 'mh-badge' }, T('activeBadge')) : null),
              detail !== '' ? h('span', { className: 'mh-rowNote' }, detail) : null),
            h(Button, {
              onClick: function () { props.onActivate(project.id) },
              disabled: isActive,
              title: T('activate')
            }, T('activate')),
            h(StageButtons, {
              status: project.status,
              onSelect: function (stage) { props.onStage(project.id, stage) }
            }),
            h('button', {
              type: 'button',
              className: 'mh-iconBtn',
              title: T('remove'),
              'aria-label': T('remove'),
              onClick: function () { props.onRemove(project.id) }
            }, '✕'))
          })))
    }

    function ChecklistCard(props) {
      var checks = props.state.checks || {}
      var done = CHECK_KEYS.filter(function (key) { return checks[key] === true }).length
      var percent = Math.round((done / CHECK_KEYS.length) * 100)
      return h('div', { className: 'mh-card' },
        h('div', { className: 'mh-checkHead' },
          h('div', { className: 'mh-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 6, 'aria-valuenow': done },
            h('div', { className: 'mh-barFill', style: { width: percent + '%' } })),
          h(Button, { onClick: props.onReset, disabled: done === 0 }, T('checkReset'))),
        h('div', { className: 'mh-checks' }, CHECK_KEYS.map(function (key) {
          var id = 'mh-check-' + key
          return h('label', { key: key, className: 'mh-check', htmlFor: id },
            h('input', {
              id: id,
              type: 'checkbox',
              checked: checks[key] === true,
              onChange: function () { props.onToggle(key) }
            }),
            h('span', null, T('check.' + key)))
        })))
    }

    // ── 3D view ────────────────────────────────────────────────────────────
    // A small software renderer: no three.js, no CDN, no WebGL. Faces are
    // projected, shaded and painted back-to-front on a 2D canvas.
    var BED_SIZE = 256
    var BED_HALF = BED_SIZE / 2
    var PLA_GRAMS_PER_CM3 = 1.24
    var SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'ring']

    function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
    function cross3(a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    }
    function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
    function unit3(a) {
      var length = Math.sqrt(dot3(a, a)) || 1
      return [a[0] / length, a[1] / length, a[2] / length]
    }

    function boxMesh(rx, ry, h) {
      var b = [[-rx, -ry, 0], [rx, -ry, 0], [rx, ry, 0], [-rx, ry, 0]]
      var t = [[-rx, -ry, h], [rx, -ry, h], [rx, ry, h], [-rx, ry, h]]
      return [
        [b[3], b[2], b[1], b[0]], [t[0], t[1], t[2], t[3]],
        [b[0], b[1], t[1], t[0]], [b[1], b[2], t[2], t[1]],
        [b[2], b[3], t[3], t[2]], [b[3], b[0], t[0], t[3]]
      ]
    }

    function ellipseRing(rx, ry, z, count) {
      var points = []
      for (var index = 0; index < count; index += 1) {
        var angle = (index / count) * Math.PI * 2
        points.push([rx * Math.cos(angle), ry * Math.sin(angle), z])
      }
      return points
    }

    function cylinderMesh(rx, ry, h, count) {
      var bottom = ellipseRing(rx, ry, 0, count)
      var top = ellipseRing(rx, ry, h, count)
      var faces = [bottom.slice().reverse(), top.slice()]
      for (var index = 0; index < count; index += 1) {
        var next = (index + 1) % count
        faces.push([bottom[index], bottom[next], top[next], top[index]])
      }
      return faces
    }

    function coneMesh(rx, ry, h, count) {
      var bottom = ellipseRing(rx, ry, 0, count)
      var apex = [0, 0, h]
      var faces = [bottom.slice().reverse()]
      for (var index = 0; index < count; index += 1) {
        faces.push([bottom[index], bottom[(index + 1) % count], apex])
      }
      return faces
    }

    function sphereMesh(rx, ry, rz, lat, lon) {
      var rings = []
      for (var i = 1; i < lat; i += 1) {
        var phi = (i / lat) * Math.PI
        var ring = []
        for (var j = 0; j < lon; j += 1) {
          var theta = (j / lon) * Math.PI * 2
          ring.push([
            rx * Math.sin(phi) * Math.cos(theta),
            ry * Math.sin(phi) * Math.sin(theta),
            rz + rz * Math.cos(phi)
          ])
        }
        rings.push(ring)
      }
      var faces = []
      for (var r = 0; r < rings.length - 1; r += 1) {
        for (var c = 0; c < lon; c += 1) {
          var d = (c + 1) % lon
          faces.push([rings[r][c], rings[r][d], rings[r + 1][d], rings[r + 1][c]])
        }
      }
      var south = [0, 0, 0]
      var north = [0, 0, 2 * rz]
      for (var k = 0; k < lon; k += 1) {
        var next = (k + 1) % lon
        faces.push([north, rings[0][k], rings[0][next]])
        faces.push([south, rings[rings.length - 1][next], rings[rings.length - 1][k]])
      }
      return faces
    }

    function ringMesh(h, rx, ry, count) {
      var outer = ellipseRing(rx, ry, 0, count)
      var inner = ellipseRing(rx * 0.55, ry * 0.55, 0, count)
      var topOuter = ellipseRing(rx, ry, h, count)
      var topInner = ellipseRing(rx * 0.55, ry * 0.55, h, count)
      var faces = []
      for (var i = 0; i < count; i += 1) {
        var next = (i + 1) % count
        faces.push(
          [outer[i], outer[next], topOuter[next], topOuter[i]],
          [inner[next], inner[i], topInner[i], topInner[next]],
          [topOuter[i], topOuter[next], topInner[next], topInner[i]],
          [outer[next], outer[i], inner[i], inner[next]]
        )
      }
      return faces
    }

    function meshFor(design) {
      var rx = design.w / 2
      var ry = design.d / 2
      var h = design.h
      switch (design.shape) {
        case 'cylinder': return cylinderMesh(rx, ry, h, 30)
        case 'sphere': return sphereMesh(rx, ry, h / 2, 12, 20)
        case 'cone': return coneMesh(rx, ry, h, 30)
        case 'ring': return ringMesh(h, rx, ry, 48)
        default: return boxMesh(rx, ry, h)
      }
    }

    /** Volume in cm³, computed from the outline rather than the mesh. */
    function estimateVolume(design) {
      var rx = design.w / 2
      var ry = design.d / 2
      var h = design.h
      var mm3
      switch (design.shape) {
        case 'cylinder': mm3 = Math.PI * rx * ry * h; break
        case 'cone': mm3 = (Math.PI * rx * ry * h) / 3; break
        case 'sphere': mm3 = (4 / 3) * Math.PI * rx * ry * (h / 2); break
        case 'ring': mm3 = Math.PI * rx * ry * h * (1 - 0.55 * 0.55); break
        default: mm3 = design.w * design.d * design.h
      }
      return Math.max(0, mm3) / 1000
    }

    function cameraAt(state) {
      var pitch = Math.max(0.06, Math.min(1.45, state.pitch))
      var targetZ = typeof state.targetZ === 'number' ? state.targetZ : 92
      var cp = Math.cos(pitch)
      var sp = Math.sin(pitch)
      var eye = [
        state.distance * cp * Math.cos(state.yaw),
        state.distance * cp * Math.sin(state.yaw),
        targetZ + state.distance * sp
      ]
      var forward = unit3(sub3([0, 0, targetZ], eye))
      var right = unit3(cross3(forward, [0, 0, 1]))
      return { eye: eye, forward: forward, right: right, up: cross3(right, forward) }
    }

    function projectPoint(point, camera, view) {
      var vector = sub3(point, camera.eye)
      var depth = dot3(vector, camera.forward)
      if (depth < 8) return null
      var focal = Math.min(view.width, view.height) * 2.1
      return {
        x: view.width / 2 + (focal * dot3(vector, camera.right)) / depth,
        y: view.height / 2 - (focal * dot3(vector, camera.up)) / depth,
        depth: depth
      }
    }

    function shade(base, factor) {
      var value = Math.max(0, Math.min(1, factor))
      return 'rgb(' + Math.round(base[0] * value) + ',' + Math.round(base[1] * value) + ',' + Math.round(base[2] * value) + ')'
    }

    function hexToRgb(hex) {
      var value = typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : 'e07b39'
      return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)]
    }

    var FILAMENT_RGB = [224, 123, 57]
    var PROGRESS_RGB = [47, 158, 143]
    var LIGHT = unit3([0.42, -0.58, 0.72])

    function volumeEdges() {
      var e = BED_HALF
      var corners = [
        [-e, -e, 0], [e, -e, 0], [e, e, 0], [-e, e, 0],
        [-e, -e, BED_SIZE], [e, -e, BED_SIZE], [e, e, BED_SIZE], [-e, e, BED_SIZE]
      ]
      var pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
      return pairs.map(function (pair) { return [corners[pair[0]], corners[pair[1]]] })
    }

    /**
     * Build the canvas display list: grid, build volume, the designed solid and,
     * while a job runs, a progress sketch.
     * @returns array of ops: { kind: 'line' | 'poly', ... }
     */
    function buildScene(options) {
      var view = options.view
      var camera = cameraAt(options.camera)
      var design = options.design
      var ops = []
      var step

      // Bed grid, every 32 mm.
      for (step = -BED_HALF; !options.modelOnly && step <= BED_HALF; step += 32) {
        ops.push({ kind: 'line', from: projectPoint([step, -BED_HALF, 0], camera, view), to: projectPoint([step, BED_HALF, 0], camera, view), color: 'rgba(122,132,148,0.20)', width: 1 })
        ops.push({ kind: 'line', from: projectPoint([-BED_HALF, step, 0], camera, view), to: projectPoint([BED_HALF, step, 0], camera, view), color: 'rgba(122,132,148,0.20)', width: 1 })
      }

      if (options.mesh) {
        var mesh = options.mesh
        var polygons = []
        var start = 0
        var scale = Math.max(0.03, options.build === undefined ? 1 : options.build)
        mesh.surfaces.forEach(function (surface) {
          var part = options.parts && options.parts[surface.part]
          var colour = part ? hexToRgb(part.color) : FILAMENT_RGB
          for (var offset = start; offset < surface.end; offset += 3) {
            var face = triangleAt(mesh, offset)
            var projected = face.map(function (point) {
              return projectPoint([point[0], point[1], point[2] * scale], camera, view)
            })
            if (projected.some(function (point) { return point === null })) continue
            var normal = unit3(cross3(sub3(face[1], face[0]), sub3(face[2], face[0])))
            var light = 0.42 + 0.58 * Math.max(0, dot3(normal, LIGHT))
            polygons.push({
              kind: 'poly',
              depth: (projected[0].depth + projected[1].depth + projected[2].depth) / 3,
              points: projected.map(function (point) { return [point.x, point.y] }),
              fill: shade(colour, light)
            })
          }
          start = surface.end
        })
        polygons.sort(function (a, b) { return b.depth - a.depth })
        if (options.modelOnly) return polygons
        for (var poly of polygons) ops.push(poly)
      }

      // The designed solid, painted back to front.
      var faces = options.mesh || options.parts ? [] : meshFor(design)
      var painted = []
      for (var index = 0; index < faces.length; index += 1) {
        var face = faces[index]
        var points = []
        var depth = 0
        var visible = true
        for (var vertex = 0; vertex < face.length; vertex += 1) {
          var projected = projectPoint(face[vertex], camera, view)
          if (projected === null) { visible = false; break }
          points.push([projected.x, projected.y])
          depth += projected.depth
        }
        if (!visible) continue
        var normal = unit3(cross3(sub3(face[1], face[0]), sub3(face[2], face[0])))
        var lit = 0.42 + 0.58 * Math.max(0, dot3(normal, LIGHT))
        painted.push({ kind: 'poly', points: points, depth: depth / face.length, fill: shade(FILAMENT_RGB, lit), stroke: 'rgba(90,52,26,0.35)', width: 1 })
      }
      painted.sort(function (a, b) { return b.depth - a.depth })
      for (var p = 0; p < painted.length; p += 1) ops.push(painted[p])

      // Progress: one glowing plane at the printed height, not a second solid.
      if (options.progress !== null && options.progress !== undefined && options.progress > 0) {
        var height = Math.max(1, (design.h * Math.min(100, options.progress)) / 100)
        var grow = 1.02
        var plane = [
          [-design.w / 2 * grow, -design.d / 2 * grow, height],
          [design.w / 2 * grow, -design.d / 2 * grow, height],
          [design.w / 2 * grow, design.d / 2 * grow, height],
          [-design.w / 2 * grow, design.d / 2 * grow, height]
        ]
        var planePoints = []
        var planeVisible = true
        for (var v = 0; v < plane.length; v += 1) {
          var pp = projectPoint(plane[v], camera, view)
          if (pp === null) { planeVisible = false; break }
          planePoints.push([pp.x, pp.y])
        }
        if (planeVisible) {
          ops.push({ kind: 'poly', points: planePoints, fill: 'rgba(61,219,196,0.10)', stroke: 'rgba(61,219,196,0.55)', width: 1 })
        }

        // Nozzle marker above the current layer.
        var nozzle = projectPoint([0, 0, height + 14], camera, view)
        if (nozzle !== null) {
          ops.push({ kind: 'poly', points: [[nozzle.x, nozzle.y - 9], [nozzle.x - 7, nozzle.y + 5], [nozzle.x + 7, nozzle.y + 5]], fill: 'rgba(58,64,74,0.9)', stroke: 'rgba(30,34,40,0.9)', width: 1 })
        }
      }

      // Build volume drawn last, as glass.
      var edges = volumeEdges()
      for (var e = 0; e < edges.length; e += 1) {
        ops.push({ kind: 'line', from: projectPoint(edges[e][0], camera, view), to: projectPoint(edges[e][1], camera, view), color: 'rgba(122,132,148,0.55)', width: 1 })
      }
      return ops
    }

    function drawOps(context, ops) {
      for (var index = 0; index < ops.length; index += 1) {
        var op = ops[index]
        if (op.kind === 'line') {
          if (!op.from || !op.to) continue
          context.strokeStyle = op.color
          context.lineWidth = op.width
          context.beginPath()
          context.moveTo(op.from.x, op.from.y)
          context.lineTo(op.to.x, op.to.y)
          context.stroke()
          continue
        }
        if (op.points.length < 3) continue
        context.beginPath()
        context.moveTo(op.points[0][0], op.points[0][1])
        for (var point = 1; point < op.points.length; point += 1) context.lineTo(op.points[point][0], op.points[point][1])
        context.closePath()
        context.fillStyle = op.fill
        context.fill()
        if (op.stroke) {
          context.strokeStyle = op.stroke
          context.lineWidth = op.width
          context.stroke()
        }
      }
    }

    function triangleAt(mesh, offset) {
      return [0, 1, 2].map(function (corner) {
        var vertex = mesh.indices[offset + corner] * 3
        return mesh.vertices.slice(vertex, vertex + 3)
      })
    }

    /** Serialize the same indexed surface shown in the viewport as binary STL. */
    function buildStl(mesh) {
      const count = mesh.indices.length / 3
      const buffer = new ArrayBuffer(84 + count * 50)
      const view = new DataView(buffer)
      view.setUint32(80, count, true)
      let offset = 84
      for (let index = 0; index < mesh.indices.length; index += 3) {
        const triangle = triangleAt(mesh, index)
        const [a, b, c] = triangle
        const ux = b[0] - a[0]
        const uy = b[1] - a[1]
        const uz = b[2] - a[2]
        const vx = c[0] - a[0]
        const vy = c[1] - a[1]
        const vz = c[2] - a[2]
        let nx = uy * vz - uz * vy
        let ny = uz * vx - ux * vz
        let nz = ux * vy - uy * vx
        const length = Math.hypot(nx, ny, nz) || 1
        nx /= length
        ny /= length
        nz /= length
        view.setFloat32(offset, nx, true)
        view.setFloat32(offset + 4, ny, true)
        view.setFloat32(offset + 8, nz, true)
        offset += 12
        for (const point of triangle) {
          view.setFloat32(offset, point[0], true)
          view.setFloat32(offset + 4, point[1], true)
          view.setFloat32(offset + 8, point[2], true)
          offset += 12
        }
        view.setUint16(offset, 0, true)
        offset += 2
      }
      return new Blob([buffer], { type: 'model/stl' })
    }

    // Store the three OPC parts of a geometry-only 3MF. Bambu Studio then uses
    // the active printer and process presets instead of importing a nozzle preset.
    function zipModel(files) {
      var encoder = new TextEncoder()
      var chunks = []
      var directory = []
      var offset = 0
      var directorySize = 0
      for (var [path, xml] of Object.entries(files)) {
        var name = encoder.encode(path)
        var data = encoder.encode(xml)
        var crc = -1
        for (var byte of data) {
          crc ^= byte
          for (var bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
        }
        crc ^= -1

        var local = new DataView(new ArrayBuffer(30))
        local.setUint32(0, 0x04034b50, true)
        local.setUint16(4, 20, true)
        local.setUint16(12, 33, true) // DOS date: 1980-01-01
        local.setUint32(14, crc, true)
        local.setUint32(18, data.length, true)
        local.setUint32(22, data.length, true)
        local.setUint16(26, name.length, true)
        chunks.push(local.buffer, name, data)

        var entry = new DataView(new ArrayBuffer(46))
        entry.setUint32(0, 0x02014b50, true)
        entry.setUint16(4, 20, true)
        new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(local.buffer, 4, 26))
        entry.setUint32(42, offset, true)
        directory.push(entry.buffer, name)
        directorySize += entry.byteLength + name.length
        offset += local.byteLength + name.length + data.length
      }

      var end = new DataView(new ArrayBuffer(22))
      end.setUint32(0, 0x06054b50, true)
      end.setUint16(8, directory.length / 2, true)
      end.setUint16(10, directory.length / 2, true)
      end.setUint32(12, directorySize, true)
      end.setUint32(16, offset, true)
      return new Blob(chunks.concat(directory, end.buffer), { type: 'model/3mf' })
    }

    function download3mf(name, mesh) {
      var vertices = []
      for (var i = 0; i < mesh.vertices.length; i += 3) {
        vertices.push('<vertex x="' + mesh.vertices[i] + '" y="' + mesh.vertices[i + 1] + '" z="' + mesh.vertices[i + 2] + '"/>')
      }
      var triangles = []
      for (var j = 0; j < mesh.indices.length; j += 3) {
        triangles.push('<triangle v1="' + mesh.indices[j] + '" v2="' + mesh.indices[j + 1] + '" v3="' + mesh.indices[j + 2] + '"/>')
      }
      var model = '<?xml version="1.0" encoding="UTF-8"?>' +
        '<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
        '<resources><object id="1" type="model"><mesh><vertices>' + vertices.join('') +
        '</vertices><triangles>' + triangles.join('') + '</triangles></mesh></object></resources>' +
        '<build><item objectid="1"/></build></model>'
      return saveModelBlob(name, '.3mf', zipModel({
        '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
        '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/>' +
          '</Relationships>',
        '3D/3dmodel.model': model
      }))
    }

    function downloadStl(name, mesh) {
      return saveModelBlob(name, '.stl', buildStl(mesh))
    }

    function saveModelBlob(name, extension, blob) {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = (name || 'magic-house').replace(/[\\/:*?"<>|]+/g, '-') + extension
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(function () { URL.revokeObjectURL(url) }, 4000)
      return true
    }

    // Read triangles directly from the downloaded file. Only the preview is
    // centred and fitted to the viewport; saving always uses the original bytes.
    function communityMesh(bytes) {
      var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      var count = bytes.length >= 84 ? view.getUint32(80, true) : 0
      var vertices = []
      if (count && 84 + count * 50 === bytes.length) {
        if (count > 100000) throw new Error('Preview too large')
        for (var face = 0; face < count; face++) {
          var start = 96 + face * 50
          for (var j = 0; j < 9; j++) vertices.push(view.getFloat32(start + j * 4, true))
        }
      } else {
        var source = new TextDecoder().decode(bytes)
        if (!/^\s*solid\b/i.test(source)) throw new Error('Invalid STL')
        var pattern = /^\s*vertex\s+(\S+)\s+(\S+)\s+(\S+)\s*$/gim
        var match
        while ((match = pattern.exec(source))) {
          vertices.push(Number(match[1]), Number(match[2]), Number(match[3]))
          if (vertices.length > 900000) throw new Error('Preview too large')
        }
      }
      if (!vertices.length || vertices.length % 9) throw new Error('Incomplete STL')
      var min = [Infinity, Infinity, Infinity]
      var max = [-Infinity, -Infinity, -Infinity]
      vertices.forEach(function (value, i) {
        if (!Number.isFinite(value)) throw new Error('Invalid coordinate')
        var axis = i % 3
        min[axis] = Math.min(min[axis], value)
        max[axis] = Math.max(max[axis], value)
      })
      var size = max.map(function (value, axis) { return value - min[axis] })
      var span = Math.max.apply(null, size)
      if (!(span > 0) || !Number.isFinite(span)) throw new Error('Empty geometry')
      var sourceVertices = []
      var sourceIndices = []
      var vertexIndex = new Map()
      for (var j = 0; j < vertices.length; j += 3) {
        var vertex = vertices.slice(j, j + 3)
        var key = vertex.join(',')
        if (!vertexIndex.has(key)) {
          vertexIndex.set(key, sourceVertices.length / 3)
          sourceVertices.push.apply(sourceVertices, vertex)
        }
        sourceIndices.push(vertexIndex.get(key))
      }
      var indices = []
      for (var i = 0; i < vertices.length; i++) {
        var axis = i % 3
        vertices[i] = ((vertices[i] - min[axis]) / span - 0.5 * size[axis] / span) * 100
        if (!axis) indices.push(i / 3)
      }
      return { vertices: vertices, indices: indices, surfaces: [{ end: indices.length }], size: size,
        source: { vertices: sourceVertices, indices: sourceIndices } }
    }

    function CommunityLibrary() {
      var [catalog, setCatalog] = useState(null)
      var [selected, select] = useState('')
      var [file, setFile] = useState(null)
      var [attempt, retry] = useState(0)
      var [upload, showUpload] = useState(false)
      var [yaw, rotate] = useState(-0.85)
      var canvas = useRef(null)
      var api = '/api/magic-house/community'
      useEffect(function () {
        var active = true
        fetch(api, { credentials: 'same-origin' }).then(readJson).then(function (result) {
          if (!active) return
          setCatalog(result)
          select(function (path) {
            return result.models.some(function (model) { return model.path === path })
              ? path : result.models.length ? result.models[0].path : ''
          })
        }).catch(function () { if (active) setCatalog({ error: true }) })
        return function () { active = false }
      }, [attempt])

      var model = catalog && catalog.models && catalog.models.find(function (entry) { return entry.path === selected })
      var id = model && model.id
      useEffect(function () {
        if (!id) return
        var active = true
        setFile(null)
        fetch(api, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: id }) }).then(readJson).then(function (result) {
          if (!active) return
          var bytes = Uint8Array.from(atob(result.data), function (c) { return c.charCodeAt(0) })
          var mesh = null
          try { mesh = communityMesh(bytes) } catch { /* Keep the original available to save. */ }
          setFile({ id: id, bytes: bytes, mesh: mesh })
        }).catch(function () { if (active) setFile({ id: id, error: true }) })
        return function () { active = false }
      }, [id, attempt])

      var current = model && file && file.id === model.id ? file : null
      var mesh = current && current.mesh
      useEffect(function () {
        if (!mesh || !canvas.current || upload) return
        var node = canvas.current
        var ctx = node.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, node.width, node.height)
        drawOps(ctx, buildScene({ view: { width: node.width, height: node.height },
          camera: { yaw: yaw, pitch: 0.55, targetZ: 0, distance: 335 }, mesh: mesh, modelOnly: true }))
      }, [mesh, yaw, upload])

      var retryButton = h(Button, { onClick: function () { retry(function (n) { return n + 1 }) } }, T('community.retry'))
      function title(entry) {
        return entry.path === 'community-models/examples/desk-tray/desk-tray.stl' ? T('community.tray') : entry.name
      }
      if (upload) return h('section', { className: 'mh-card' },
        h('h2', { className: 'mh-h2' }, T('community.upload')),
        h('p', null, T('community.notice')),
        h(Button, { onClick: function () { showUpload(false) } }, T('community.back')))
      return h('section', { className: 'mh-card' },
        h('div', { className: 'mh-blockHead' }, h('h2', { className: 'mh-h2' }, T('community.heading')),
          h(Button, { onClick: function () { showUpload(true) } }, T('community.upload'))),
        !catalog ? h('p', null, T('loading')) : catalog.error ? h('p', null, T('community.failed'), ' ', retryButton)
          : h('div', null,
            catalog.offline ? h('p', { className: 'mh-hint' }, T('community.offline')) : null,
            catalog.models.length ? h('div', { className: 'mh-cardActions' }, catalog.models.map(function (entry) {
              return h('button', { type: 'button', key: entry.path, className: 'mh-filter', 'aria-pressed': selected === entry.path,
                onClick: function () { select(entry.path) } }, title(entry))
            })) : h('p', null, T('community.empty')),
            model && !current ? h('p', null, T('community.loading')) : null,
            current && current.error ? h('p', null, T('community.failed'), ' ', retryButton) : null,
            current && current.bytes ? h('div', null,
              mesh ? h('canvas', { className: 'mh-communityPreview', width: 600, height: 300, ref: canvas,
                role: 'img', 'data-testid': 'community-preview', 'aria-label': title(model) }) : h('p', null, T('community.noPreview')),
              mesh ? h('p', { className: 'mh-hint' }, mesh.size.map(function (n) { return +n.toFixed(2) }).join(' × ') + ' mm') : null,
              h('div', { className: 'mh-cardActions' },
                mesh ? h(Button, { onClick: function () { rotate(function (angle) { return angle + Math.PI / 4 }) } }, T('community.rotate')) : null,
                mesh ? h(Button, { variant: 'primary', onClick: function () {
                  download3mf(model.name, mesh.source)
                } }, T('community.save3mf')) : null,
                h(Button, { variant: mesh ? undefined : 'primary', onClick: function () {
                  saveModelBlob(model.name, '.stl', new Blob([current.bytes], { type: 'model/stl' }))
                } }, T('community.save')))) : null))
    }

    function designTitle(design) {
      return T('shape.' + design.shape) + ' ' + design.w + '×' + design.d + '×' + design.h + ' mm'
    }

    function designPrompt(design) {
      var shape = T('shape.' + design.shape)
      if (L() === 'en') {
        return [
          'I print on a Bambu Lab P2S at home (256 x 256 x 256 mm build volume, 0.4 mm nozzle, PLA).',
          'I want to print a ' + design.shape + ' whose bounding size is ' + design.w + ' x ' + design.d + ' x ' + design.h + ' mm (width x depth x height).',
          'Tell me whether that size needs scaling, then walk me through modelling it in Bambu Studio step by step: which primitives, which chamfers, supports or not, and which face to put on the plate.',
          'Estimate a realistic filament weight and time range, and name the one thing most likely to fail for this shape.',
          'Ask me two questions before we start.'
        ].join('\n')
      }
      return [
        '我在家玩 Bambu Lab P2S 打印机（打印范围 256 × 256 × 256 毫米，标配 0.4 毫米喷嘴，常用 PLA）。',
        '我想打印一个' + shape + '，外形尺寸是 ' + design.w + ' × ' + design.d + ' × ' + design.h + ' 毫米（长 × 宽 × 高）。',
        '帮我：① 先说这个尺寸要不要缩放；② 一步一步告诉我在 Bambu Studio 里怎么建（用哪些基本体、要不要倒角、要不要支撑、哪个面朝下）；③ 估一个更真实的克数和时间范围；④ 指出这个形状最容易失败的地方。',
        '先问我两个问题再动手。'
      ].join('\n')
    }

    /** Status + result of one AI design run: what it made, its colours and material. */
    function AiPanel(props) {
      var adjustFieldRef = useRef(null)
      var ai = props.ai
      var spec = ai.spec
      if (spec === null) {
        var label = ai.phase === 'thinking' ? T('aiThinking') : ai.phase === 'error' ? T('aiFailed') : T('aiBuilding')
        return h('section', { className: 'mh-card mh-ai mh-aiBusy' },
          h('div', { className: 'mh-aiHead' },
            h('span', { className: 'mh-aiSpinner', 'aria-hidden': true }),
            h('div', { className: 'mh-briefTitle' },
              h(Kicker, null, T('aiModel')),
              h('b', null, label))),
          ai.error !== '' ? h('p', { className: 'mh-hint' }, ai.error) : null,
          h('div', { className: 'mh-cardActions' },
            h(Button, { onClick: props.onRetry }, T('overview.next'))))
      }
      var selected = typeof ai.selected === 'number' ? ai.selected : 0
      var part = spec.parts[selected] || spec.parts[0]
      return h('section', { className: 'mh-card mh-ai' },
        h('div', { className: 'mh-aiHead' },
          h('div', { className: 'mh-briefTitle' },
            h(Kicker, null, T('aiDone')),
            h('b', null, spec.name)),
          h('span', { className: 'mh-pill', 'data-state': ai.source === 'model' ? 'printing' : 'idle' },
            ai.source === 'model' ? T('aiByModel') : T('aiLocal'))),
        spec.parts[0].shape === 'keychain' ? h('label', null, 'Name (A–Z) ',
          h('input', { key: spec.parts[0].id + ':' + spec.parts[0].label, defaultValue: spec.parts[0].label || 'MIA', maxLength: 6,
            onBlur: function (event) {
              var value = event.target.value.trim().toUpperCase()
              if (/^[A-Z]{1,6}$/.test(value)) props.onLabel(value)
              else event.target.value = spec.parts[0].label || 'MIA'
            } })) : null,
        spec.parts[0].shape === 'keychain' ? h('p', { className: 'mh-hint' }, 'Ø ' + (spec.parts[0].holeDiameter ?? 5) + ' mm · R ' + (spec.parts[0].cornerRadius ?? 0) + ' mm') : spec.tagline !== '' ? h('p', { className: 'mh-hint' }, spec.tagline) : null,
        ai.error !== '' ? h('p', { className: 'mh-hint' }, ai.error) : null,

        h('div', { className: 'mh-aiRow' },
          h(Kicker, null, T('aiParts')),
          h('div', { className: 'mh-partChips' }, spec.parts.map(function (item, index) {
            return h('button', {
              key: item.id || index,
              type: 'button',
              className: index === selected ? 'mh-partChip mh-partChipActive' : 'mh-partChip',
              'aria-pressed': index === selected,
              onClick: function () { props.onSelect(index) }
            },
            h('span', { className: 'mh-swatch', style: { background: item.color } }),
            h('span', null, (item.operation === 'subtract' ? T('partCut') + ' · ' : '') + T('shape.' + item.shape)),
            h('span', { className: 'mh-hint mh-num' }, item.w + '×' + item.d + '×' + item.h))
          }))),
        h('div', { className: 'mh-aiRow' },
          h(Kicker, null, T('aiPalette') + ' · ' + T('aiSelectedPart') + ' ' + (selected + 1)),
          h('div', { className: 'mh-swatches' }, PALETTE.map(function (hex) {
            return h('button', {
              key: hex,
              type: 'button',
              className: part.color === hex ? 'mh-swatchBig mh-swatchActive' : 'mh-swatchBig',
              style: { background: hex },
              'aria-label': hex,
              'aria-pressed': part.color === hex,
              onClick: function () { props.onColour(hex) }
            })
          }))),
        h('div', { className: 'mh-aiRow' },
          h(Kicker, null, T('aiMaterial')),
          h('div', { className: 'mh-chips' }, MATERIALS.map(function (material) {
            return h('button', {
              key: material,
              type: 'button',
              className: 'mh-filter',
              'aria-pressed': spec.material === material,
              onClick: function () { props.onMaterial(material) }
            }, material)
          }))),
        h('p', { className: 'mh-hint' }, T('aiMaterialNote')),
        h('div', { className: 'mh-aiRow mh-adjustRow' },
          h(Kicker, null, T('aiAdjustSend')),
          h('div', { className: 'mh-adjustInput' },
            h('input', {
              type: 'text',
              className: 'mh-adjustField',
              placeholder: T('aiAdjustPlaceholder'),
              disabled: props.adjusting === true,
              onKeyDown: function (event) {
                if (event.key === 'Enter' && event.target.value.trim()) {
                  props.onAdjust(event.target.value.trim())
                  event.target.value = ''
                }
              },
              ref: adjustFieldRef
            }),
            h(Button, {
              variant: 'primary',
              disabled: props.adjusting === true,
              onClick: function () {
                var input = adjustFieldRef.current
                if (input && input.value.trim()) {
                  props.onAdjust(input.value.trim())
                  input.value = ''
                }
              }
            }, props.adjusting ? T('aiAdjusting') : T('aiAdjustSend')))),
        props.adjustError ? h('p', { className: 'mh-hint', style: { color: '#FF6F91' } }, props.adjustError) : null,
        props.adjustDone ? h('p', { className: 'mh-hint', style: { color: '#4FB06D' } }, T('aiAdjustDone')) : null,
        h('div', { className: 'mh-cardActions' },
          h(Button, { variant: 'primary', disabled: !props.geometry.mesh, onClick: props.onDownload }, T('aiDownload')),
          h(Button, { disabled: !props.geometry.mesh, onClick: props.onDownloadStl }, T('downloadStl')),
          h(Button, { onClick: props.onSave }, T('aiSave')),
          h(Button, { onClick: props.onReroll }, T('aiAgain')),
          h(Button, { onClick: props.onManual }, T('aiManual'))),
        props.nozzleDiameter != null ? h('p', { className: 'mh-hint' },
          T('printerDiameter') + ' Ø ' + props.nozzleDiameter + ' mm') : null,
        h('p', { className: 'mh-hint', role: 'status' }, T(props.geometry.mesh ? 'aiPrintHint' : props.geometry.error ? 'meshUnavailable' : 'meshLoading')))
    }

    function validDesignSize(design) {
      return ['w', 'd', 'h'].every(function (key) {
        return Number.isFinite(design[key]) && design[key] >= 4 && design[key] <= BED_SIZE
      })
    }

    function Model3DCard(props) {
      var [design, setDesign] = useState({ shape: 'box', w: 80, d: 60, h: 40 })
      var [camera, setCamera] = useState({ yaw: -0.85, pitch: 0.44, zoom: 1 })
      var [dragging, setDragging] = useState(false)
      var [expanded, setExpanded] = useState(false)
      var [build, setBuild] = useState(1)
      var [tick, setTick] = useState(0)
      var canvasRef = useRef(null)
      var dragRef = useRef(null)
      var fits = validDesignSize(design)
      var manualGeometry = useGeometry(!props.spec && fits
        ? [Object.assign({}, design, { x: 0, y: 0, z: 0 })] : null)
      var geometry = props.spec ? props.geometry : manualGeometry
      var progress = typeof props.progress === 'number' ? props.progress : null
      var active = props.active || null
      // Frame whatever is being shown: one design, or the whole AI assembly.
      var spec = props.spec || null
      var fitSpan = Math.max(20, design.w, design.d, design.h)
      var fitZ = design.h
      if (spec !== null && Array.isArray(spec.parts) && spec.parts.length > 0) {
        fitSpan = 20
        for (var partAt = 0; partAt < spec.parts.length; partAt += 1) {
          var partBox = spec.parts[partAt]
          fitSpan = Math.max(fitSpan, partBox.w + Math.abs(partBox.x) * 2, partBox.d + Math.abs(partBox.y) * 2)
          fitZ = Math.max(fitZ, partBox.z + partBox.h)
        }
        fitSpan = Math.max(fitSpan, fitZ * 0.8)
      }
      var distance = Math.max(300, Math.min(1100, fitSpan * 3.4)) * camera.zoom
      var targetZ = fitZ * 0.5

      // Grow the evaluated surface from the print bed.
      useEffect(function () {
        if (props.phase !== 'building' || typeof requestAnimationFrame !== 'function') {
          setBuild(1)
          return
        }
        var started = 0
        var frame = 0
        setBuild(0)
        var step = function step(now) {
          if (started === 0) started = now
          var value = Math.min(1, (now - started) / 2400)
          setBuild(value)
          if (value < 1) frame = requestAnimationFrame(step)
          else if (typeof props.onBuilt === 'function') props.onBuilt()
        }
        frame = requestAnimationFrame(step)
        return function () { cancelAnimationFrame(frame) }
      }, [props.phase])

      useEffect(function () {
        var canvas = canvasRef.current
        if (!canvas || typeof canvas.getContext !== 'function') return
        var wrap = canvas.parentElement
        var width = Math.max(240, wrap ? wrap.clientWidth : 640)
        // The wrapper owns the height (540, or taller when expanded); measure it.
        var height = Math.max(240, wrap && wrap.clientHeight ? wrap.clientHeight : 540)
        var ratio = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
        canvas.style.width = width + 'px'
        canvas.style.height = height + 'px'
        var context = canvas.getContext('2d')
        if (!context) return
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
        context.clearRect(0, 0, width, height)
        var spec = props.spec || null
        var ops = buildScene({
          view: { width: width, height: height },
          camera: { yaw: camera.yaw, pitch: camera.pitch, distance: distance, targetZ: targetZ },
          design: design,
          mesh: geometry.mesh,
          parts: spec === null ? null : spec.parts,
          build: spec === null ? 1 : build,
          progress: progress
        })
        drawOps(context, ops)
      }, [camera.yaw, camera.pitch, camera.zoom, design.shape, design.w, design.d, design.h, progress, expanded, tick, props.spec, geometry.mesh, build])

      useEffect(function () {
        if (typeof ResizeObserver !== 'function') return
        var canvas = canvasRef.current
        if (!canvas || !canvas.parentElement) return
        var observer = new ResizeObserver(function () { setTick(function (value) { return value + 1 }) })
        observer.observe(canvas.parentElement)
        return function () { observer.disconnect() }
      }, [])

      useEffect(function () {
        var canvas = canvasRef.current
        if (!canvas || typeof canvas.addEventListener !== 'function') return
        var onWheel = function (event) {
          event.preventDefault()
          var delta = event.deltaY > 0 ? 1.08 : 0.92
          setCamera(function (current) {
            return Object.assign({}, current, { zoom: Math.max(0.45, Math.min(2.6, current.zoom * delta)) })
          })
        }
        canvas.addEventListener('wheel', onWheel, { passive: false })
        return function () { canvas.removeEventListener('wheel', onWheel) }
      }, [])

      // Follow the project the child picked: a stored size becomes the shape here.
      useEffect(function () {
        var stored = props.active && props.active.size ? props.active.size : null
        setDesign(stored ? { shape: stored.shape, w: stored.w, d: stored.d, h: stored.h }
          : { shape: 'box', w: 80, d: 60, h: 40 })
      }, [props.activeId])

      var startDrag = function (event) {
        dragRef.current = { x: event.clientX, y: event.clientY, yaw: camera.yaw, pitch: camera.pitch }
        setDragging(true)
        if (typeof event.currentTarget.setPointerCapture === 'function') event.currentTarget.setPointerCapture(event.pointerId)
      }
      var moveDrag = function (event) {
        var start = dragRef.current
        if (!start) return
        var yaw = start.yaw - (event.clientX - start.x) * 0.009
        var pitch = Math.max(0.06, Math.min(1.45, start.pitch + (event.clientY - start.y) * 0.008))
        setCamera(function (current) { return Object.assign({}, current, { yaw: yaw, pitch: pitch }) })
      }
      var endDrag = function () {
        dragRef.current = null
        setDragging(false)
      }

      var setSize = function (key, value) {
        var parsed = value === '' ? '' : Number(value)
        setDesign(function (current) {
          var next = Object.assign({}, current)
          next[key] = parsed
          return next
        })
      }

      var volume = geometry.mesh ? geometry.mesh.volume / 1000 : estimateVolume(design)
      var over = Math.max(design.w, design.d, design.h) - BED_SIZE

      var preset = function (yaw, pitch, zoom) {
        setCamera({ yaw: yaw, pitch: pitch, zoom: zoom })
      }

      var viewport = h('div', {
          className: 'mh-canvasWrap mh-viewport',
          'data-testid': 'magic-canvas-wrap',
          'data-expanded': expanded ? 'true' : 'false'
        },
          h('span', { className: 'mh-corner mh-cornerTL', 'aria-hidden': true }),
          h('span', { className: 'mh-corner mh-cornerTR', 'aria-hidden': true }),
          h('span', { className: 'mh-corner mh-cornerBL', 'aria-hidden': true }),
          h('span', { className: 'mh-corner mh-cornerBR', 'aria-hidden': true }),
          h('div', { className: 'mh-hudTop' },
            h(Kicker, null, T('design.viewport')),
            h('span', { className: 'mh-hudTag' }, T('design.scale'))),
          h('div', { className: 'mh-hudBottom' },
            h('span', { className: 'mh-hudTag' }, '256 × 256 × 256 mm'),
            h('button', {
              type: 'button',
              className: 'mh-vpButton',
              'aria-pressed': expanded,
              onClick: function () { setExpanded(function (value) { return !value }) }
            }, expanded ? T('view3dShrink') : T('view3dExpand'))),
          h('span', { className: 'mh-scanline', 'aria-hidden': true }),
          h('canvas', {
            ref: canvasRef,
            className: 'mh-canvas',
            'data-dragging': dragging ? 'true' : 'false',
            'data-testid': 'magic-canvas',
            role: 'img',
            'aria-label': T('view3dHeading') + ': ' + designTitle(design),
            onPointerDown: startDrag,
            onPointerMove: moveDrag,
            onPointerUp: endDrag,
            onPointerCancel: endDrag,
            onPointerLeave: endDrag
          }))
      return h('div', { className: 'mh-card mh-3d' },
        spec === null ? h('div', { className: 'mh-3dRow' },
          h('span', { className: 'mh-hint' }, T('view3dShape')),
          h('span', { className: 'mh-seg' }, SHAPES.map(function (shape) {
            return h('button', {
              key: shape,
              type: 'button',
              'aria-pressed': design.shape === shape,
              onClick: function () { setDesign(function (current) { return Object.assign({}, current, { shape: shape }) }) }
            }, T('shape.' + shape))
          })),
          h('span', { className: 'mh-seg' },
            h('button', { type: 'button', onClick: function () { preset(-0.85, 0.44, 1) } }, T('view3dIso')),
            h('button', { type: 'button', onClick: function () { preset(-1.5707963, 0.18, 1) } }, T('view3dFront')),
            h('button', { type: 'button', onClick: function () { preset(-1.5707963, 1.4499, 1) } }, T('view3dTop')))) : null,
        spec === null ? h('div', { className: 'mh-3dRow' },
          ['w', 'd', 'h'].map(function (key, index) {
            var label = index === 0 ? T('view3dLength') : index === 1 ? T('view3dWidth') : T('view3dHeight')
            return h('label', { key: key, className: 'mh-field mh-fieldInline' },
              h('span', null, label),
              h('input', {
                className: 'mh-number',
                type: 'number',
                min: 4,
                max: BED_SIZE,
                step: 'any',
                'aria-invalid': !Number.isFinite(design[key]) || design[key] < 4 || design[key] > BED_SIZE,
                value: design[key],
                'aria-label': label,
                onChange: function (event) { setSize(key, event.target.value) }
              }),
              h('span', { className: 'mh-unit' }, 'mm'))
          })) : null,
        (spec === null || geometry.mesh) ? h('div', { className: 'mh-hud' },
          h('span', null, T('view3dVolume') + ' ', h('b', null, volume.toFixed(1) + ' cm³')),
          h('span', null, T('view3dSolid') + ' ', h('b', null, (volume * PLA_GRAMS_PER_CM3).toFixed(0) + ' g')),
          spec || fits ? h('span', { className: 'mh-ok' }, T('view3dFits')) : null,
          progress !== null
            ? h('span', null, T('view3dProgress') + ' ', h('b', null, progress + '%'))
            : null) : null,
        spec === null && !fits ? h('p', { className: 'mh-warn', role: 'status' },
          over > 0 ? T('view3dOver') + ' +' + over + ' mm. ' + T('view3dRange') : T('view3dRange')) : null,
        spec === null ? h('div', { className: 'mh-cardActions' },
          h(Button, { variant: 'primary', disabled: !fits, onClick: function () { if (fits) props.onAdd(design) } },
            active ? T('view3dApply') : T('view3dAdd')),
          props.onAsk ? h(Button, { disabled: !fits, onClick: function () { if (fits) props.onAsk(design) } }, T('view3dAsk')) : null,
          h(Button, { disabled: !fits || !manualGeometry.mesh, onClick: function () {
            if (fits && manualGeometry.mesh) download3mf(designTitle(design), manualGeometry.mesh)
          } }, T('aiDownload')),
          h(Button, { disabled: !fits || !manualGeometry.mesh, onClick: function () {
            if (fits && manualGeometry.mesh) downloadStl(designTitle(design), manualGeometry.mesh)
          } }, T('downloadStl')),
          manualGeometry.error ? h('p', { className: 'mh-hint', role: 'status' }, T('meshUnavailable')) : null) : null,
        viewport,
        h('p', { className: 'mh-hint' }, T('view3dHint')),
        spec === null ? h('p', { className: 'mh-hint' }, T('view3dEstimate')) : null)
    }


    // ── the pet ────────────────────────────────────────────────────────────
    // Jumpy dances to the printer's own telemetry: it only dances while a job
    // runs, each fresh report throws a kick, and a poke makes it leap.
    var PET_BASE = { width: 240, height: 204 }
    var PET_STRIP = 26
    var PET_SCALE = { normal: 1, large: 1.75 }

    function petSnapshot(print) {
      if (print === null || typeof print !== 'object') return { state: 'idle', progress: null, layer: null, heat: 0, error: 0 }
      return {
        state: typeof print.state === 'string' ? print.state : 'idle',
        progress: typeof print.progress === 'number' ? print.progress : null,
        layer: typeof print.layer === 'number' ? print.layer : null,
        heat: typeof print.nozzle === 'number' ? Math.max(0, Math.min(1, print.nozzle / 250)) : 0,
        error: typeof print.error === 'number' ? print.error : 0,
        speed: typeof print.speedMagnitude === 'number' ? print.speedMagnitude : null,
      }
    }

    // Rows 0–2 are full acting sequences. The last row contains three shorter clips.
    // Repeated exposures hold the listening pose, clap contact and settling poses.
    var PET_CLIPS = {
      idle: { row: 0, fps: 9, frames: [0,0,0,0,1,2,3,4,5,5,5,6,7,8,9,10,11,11,11,11] },
      dance: { row: 1, frames: [0,1,2,3,4,5,6,7,8,9,10,11] },
      cheer: { row: 2, fps: 11, frames: [0,1,2,3,4,5,5,6,7,7,8,9,10,11,11,11] },
      sleepy: { row: 3, fps: 3, frames: [0,1,2,3,2,1] },
      poke: { row: 3, fps: 6, frames: [4,5,6,6,7,7,5,4] },
      dizzy: { row: 3, fps: 4, frames: [8,8,9,10,10,11,11,9] }
    }

    var sin = Math.sin

    // Each move returns [horizontal offset, lift, tilt, width, height].
    // All motions arrive back at the ground line when the phrase ends.
    var PET_MOVES = [
      function bounce(p) { return [0, 15 * Math.abs(sin(p)), 0, 1, 1] },
      function sway(p) { return [20 * sin(p / 2), 0, 0.18 * sin(p / 2), 1, 1] },
      function twist(p) { return [0, 2 * Math.abs(sin(p)), 0.23 * sin(p * 2), 1 + 0.08 * sin(p), 1] },
      function jump(p, s) { return [0, (24 + s * 6) * Math.pow(Math.abs(sin(p / 2)), 1.5), 0, 1, 1] },
      function spin(p) { return [0, 5 * Math.abs(sin(p)), 0, Math.cos(p / 2), 1] },
      function tiptoe(p) { return [4 * sin(p), 3 * Math.abs(sin(p * 2)), 0.06 * sin(p), 1, 1 + 0.07 * Math.abs(sin(p))] },
      function sidestep(p) { return [30 * sin(p / 2), 9 * Math.abs(sin(p)), 0, 1, 1] },
      function bow(p) { return [0, 0, 0.36 * Math.pow(sin(p / 2), 2), 1, 1 - 0.2 * Math.pow(sin(p / 2), 2)] },
      function moonwalk(p) { return [30 * sin(p / 4), 2 * Math.abs(sin(p * 2)), -0.11 * sin(p / 4), 1, 1] },
      function squat(p) { return [0, 0, 0, 1 + 0.16 * Math.abs(sin(p / 2)), 1 - 0.25 * Math.abs(sin(p / 2))] },
      function pendulum(p) { return [10 * sin(p / 4), 5 * Math.abs(sin(p / 4)), 0.4 * sin(p / 4), 1, 1] },
      function zigzag(p) { return [23 * sin(p / 2), 20 * Math.pow(sin(p / 2), 2), -0.24 * sin(p / 2), 1, 1] }
    ]

    function nextPetMove(bag, previous) {
      if (bag.length === 0) {
        PET_MOVES.forEach(function (move) { bag.push(move) })
        for (var i = bag.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1))
          var move = bag[i]
          bag[i] = bag[j]
          bag[j] = move
        }
        if (bag[bag.length - 1] === previous) bag.unshift(bag.pop())
      }
      return bag.pop()
    }

    /** Which face to wear: the printer's state first, a poke overrides briefly. */
    function petMood(snapshot, poking) {
      if (poking) return 'poke'
      if (snapshot.error > 0) return 'dizzy'
      if (snapshot.state === 'running') return 'dance'
      if (snapshot.state === 'finish') return 'cheer'
      if (snapshot.state === 'pause') return 'sleepy'
      return 'idle'
    }

    // Fetch through the same host connection as the other plugin resources.
    var petArt
    function loadPetArt() {
      if (!petArt) {
        petArt = fetch('/api/magic-house/pet-art', { credentials: 'same-origin' }).then(readJson).then(function (asset) {
          return new Promise(function (resolve, reject) {
            var image = new Image()
            image.onload = function () { resolve(image) }
            image.onerror = function () { reject(new Error('Could not decode pet illustration')) }
            image.src = asset.src
          })
        }).catch(function (error) {
          petArt = null
          throw error
        })
      }
      return petArt
    }

    function Pet(props) {
      var canvasRef = useRef(null)
      var print = props.print || null
      var live = useRef(petSnapshot(print))
      var [poking, setPoking] = useState(false)
      var pokeTimer = useRef(null)
      var snapshot = petSnapshot(print)
      snapshot.reports = typeof props.reports === 'number' ? props.reports : 0
      live.current = snapshot
      var mood = petMood(snapshot, poking)
      var scale = PET_SCALE[props.size === 'large' ? 'large' : 'normal']

      useEffect(function () {
        var canvas = canvasRef.current
        if (!canvas || typeof canvas.getContext !== 'function') return
        var ratio = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)
        var width = Math.round(PET_BASE.width * scale)
        var height = Math.round(PET_BASE.height * scale)
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
        canvas.style.width = width + 'px'
        canvas.style.height = height + 'px'
        var context = canvas.getContext('2d')
        if (!context) return

        var reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        var clock = 0
        var lastTime = null
        var beat = 0
        var previous = { reports: snapshot.reports, progress: snapshot.progress, at: null }
        var danceBeats = 0
        var phraseStart = 0
        var phraseLength = 4
        var moveBag = []
        var danceMove = nextPetMove(moveBag, null)
        var illustration = null
        var disposed = false
        var speed = 0.6
        var beatsPerSecond = 0
        var notes = []
        // The strip sits on the card, not a dark console, so its text follows the
        // theme ink the host already puts on this subtree.
        var ink = '#1b1f24'
        try {
          var style = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(canvas.parentElement) : null
          var resolved = style ? String(style.getPropertyValue('--mh-ink') || '').trim() : ''
          if (resolved !== '') ink = resolved
        } catch (error) {
          // A blocked style read keeps the light default.
        }

        var draw = function () {
          var state = live.current
          var pokeNow = poking
          var currentMood = petMood(state, pokeNow)
          var running = currentMood === 'dance'
          var happy = running || pokeNow || currentMood === 'cheer'
          context.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0)
          context.clearRect(0, 0, PET_BASE.width, PET_BASE.height)

          var cx = PET_BASE.width / 2
          var groundY = PET_BASE.height - PET_STRIP - 10
          var cy = groundY - 72
          context.beginPath()
          context.ellipse(cx, groundY, 36, 4, 0, 0, Math.PI * 2)
          context.fillStyle = 'rgba(15, 23, 34, 0.14)'
          context.fill()

          if (illustration) {
            var cell = illustration.naturalWidth / 12
            var clip = PET_CLIPS[currentMood]
            var exposure = running ? danceBeats * 3 : clock * clip.fps
            var frameIndex = reduced ? 0 : Math.floor(exposure) % clip.frames.length
            // Every drawing has the same ground line at y=244 in its 256px cell.
            var pose = running && !reduced ? danceMove((danceBeats - phraseStart) * Math.PI, speed) : [0, 0, 0, 1, 1]
            var tilt = pose[2]
            var cos = Math.cos(tilt)
            var angleSin = Math.sin(tilt)
            context.save()
            context.setTransform(ratio * scale * cos * pose[3], ratio * scale * angleSin * pose[3],
              -ratio * scale * angleSin * pose[4], ratio * scale * cos * pose[4],
              ratio * scale * (cx + pose[0]), ratio * scale * (groundY - pose[1]))
            context.drawImage(illustration, clip.frames[frameIndex] * cell, clip.row * cell, cell, cell,
              -82, -164 * 244 / 256, 164, 164)
            context.restore()
          } else {
            context.save()
            context.fillStyle = ink
            context.textAlign = 'center'
            context.fillText(T('pet.name'), cx, cy)
            context.restore()
          }

          // Emotes.
          if (currentMood === 'dizzy') {
            context.fillStyle = 'rgba(212, 167, 44, 0.9)'
            context.font = '600 14px ui-monospace, monospace'
            context.fillText('!', cx + 40, cy - 40)
          } else if (happy) {
            for (var spark = 0; spark < 4; spark += 1) {
              var angle = clock * (1.3 + spark * 0.45) + spark * 1.9
              var distance = 56 + spark * 8
              var sx = cx + Math.cos(angle) * distance
              var sy = cy + Math.sin(angle * 1.25) * (distance * 0.6)
              var flicker = 0.35 + 0.65 * Math.abs(Math.sin(clock * 3 + spark))
              context.fillStyle = 'rgba(61, 219, 196, ' + (0.55 * flicker) + ')'
              context.beginPath()
              context.arc(sx, sy, 2.6 * flicker + 1, 0, Math.PI * 2)
              context.fill()
            }
          } else if (currentMood === 'sleepy') {
            context.fillStyle = 'rgba(160, 178, 198, 0.75)'
            context.font = '600 12px ui-monospace, monospace'
            for (var z = 0; z < 3; z += 1) {
              var zy = cy - 46 - z * 13 - ((clock * 9 + z * 5) % 12)
              context.fillText('z', cx + 42 + z * 7, zy)
            }
          }

          // The rhythm strip: the same beat that moves the body, made visible.
          var stripY = PET_BASE.height - PET_STRIP
          context.strokeStyle = 'rgba(122,132,148,0.35)'
          context.lineWidth = 1
          context.beginPath()
          context.moveTo(18, stripY)
          context.lineTo(PET_BASE.width - 18, stripY)
          context.stroke()

          var pips = 10
          var active = Math.floor(beat * pips)
          for (var pip = 0; pip < pips; pip += 1) {
            var pipX = 22 + pip * 12
            var lit = running && pip === active
            var recent = running && pip < active
            context.beginPath()
            context.arc(pipX, stripY + 9, lit ? 4 : 2.6, 0, Math.PI * 2)
            context.fillStyle = lit ? '#3ddbc4'
              : recent ? 'rgba(61,219,196,0.45)'
                : 'rgba(122,132,148,0.3)'
            context.fill()
            if (lit) {
              context.shadowColor = 'rgba(61,219,196,0.8)'
              context.shadowBlur = 10
              context.fill()
              context.shadowBlur = 0
            }
          }

          // Speed bar: how hard the printer is running right now.
          var barX = 22
          var barY = stripY + 17
          var barW = 120
          context.fillStyle = 'rgba(122,132,148,0.22)'
          context.fillRect(barX, barY, barW, 3)
          var fill = Math.max(0, Math.min(1, (speed - 0.4) / 1.3))
          context.fillStyle = running ? 'rgba(61,219,196,0.85)' : 'rgba(122,132,148,0.4)'
          context.fillRect(barX, barY, barW * fill, 3)

          context.fillStyle = ink
          context.globalAlpha = running ? 0.9 : 0.5
          context.font = '600 10px ui-monospace, monospace'
          context.fillText(running ? (beatsPerSecond.toFixed(1) + ' Hz') : '--', barX + barW + 10, barY + 4)
          context.globalAlpha = 1

          // Music notes drift up while it dances, more of them when it is fast.
          if (running) {
            if (notes.length === 0) {
              for (var n = 0; n < 3; n += 1) notes.push({ x: (Math.random() - 0.5) * 90, y: Math.random() * 40, life: Math.random() })
            }
            for (var index = 0; index < notes.length; index += 1) {
              var note = notes[index]
              note.life += 0.006 + speed * 0.004
              if (note.life > 1) { note.life = 0; note.x = (Math.random() - 0.5) * 90; note.y = 0 }
              var liftNote = note.life * 60
              context.fillStyle = 'rgba(61, 219, 196, ' + (1 - note.life) * 0.75 + ')'
              context.font = '600 ' + Math.round(10 + speed * 4) + 'px ui-monospace, monospace'
              context.fillText(index % 2 === 0 ? '♪' : '♫', cx + note.x, cy - 46 - liftNote)
            }
          }
        }

        var frame = function (now) {
          if (disposed) return
          var delta = lastTime === null ? 0 : Math.max(0, Math.min(0.05, (now - lastTime) / 1000))
          lastTime = now
          clock += delta
          var state = live.current
          var pokeNow = poking
          var currentMood = petMood(state, pokeNow)
          var running = currentMood === 'dance'

          // Speed: the printer's own speed mode when it reports one, else how fast
          // progress is moving. Smoothed so a single report cannot jerk the dance.
          var rawSpeed = 0.6
          if (typeof state.speed === 'number') rawSpeed = Math.max(0.45, Math.min(1.7, state.speed / 100))
          if (state.progress !== null && previous.progress !== null && state.reports !== previous.reports) {
            var gained = Math.max(0, state.progress - previous.progress)
            rawSpeed = Math.max(rawSpeed, Math.min(1.7, 0.6 + gained * 0.25))
          }
          speed += (rawSpeed - speed) * Math.min(1, delta * 1.6)

          if (state.reports !== previous.reports) {
            previous.reports = state.reports
            previous.progress = state.progress
          }
          if (running) {
            beatsPerSecond = 1.3 + speed * 2.2
            danceBeats += delta * beatsPerSecond
            beat = danceBeats % 1
            if (danceBeats - phraseStart >= phraseLength) {
              phraseStart += phraseLength
              phraseLength = Math.random() < 0.5 ? 4 : 8
              danceMove = nextPetMove(moveBag, danceMove)
            }
          }

          draw()
          scheduleFrame()
        }

        var useRaf = typeof requestAnimationFrame === 'function'
        var scheduleFrame = function () {
          frameHandle = useRaf ? requestAnimationFrame(frame) : setTimeout(function () { frame(Date.now()) }, 40)
        }

        loadPetArt().then(function (image) {
          if (disposed) return
          illustration = image
          draw()
        }).catch(function () { /* The pet name and status remain visible offline. */ })

        var frameHandle = 0
        if (reduced) {
          draw()
        } else {
          scheduleFrame()
        }

        return function () {
          disposed = true
          if (useRaf) cancelAnimationFrame(frameHandle)
          else clearTimeout(frameHandle)
        }
      }, [mood, scale])

      var poke = function () {
        setPoking(true)
        if (pokeTimer.current !== null) clearTimeout(pokeTimer.current)
        pokeTimer.current = setTimeout(function () { setPoking(false) }, 1200)
      }

      var speedName = snapshot.speed === null ? ''
        : snapshot.speed <= 70 ? 'silent'
          : snapshot.speed <= 110 ? 'standard'
            : snapshot.speed <= 140 ? 'sport' : 'ludicrous'
      var caption = mood === 'dance' ? 'dancing'
        : mood === 'sleepy' ? 'paused'
          : mood === 'cheer' ? 'done'
            : mood === 'dizzy' ? 'dizzy'
              : 'idle'

      return h('div', { className: 'mh-petCard', 'data-big': props.size === 'large' ? 'true' : 'false' },
        h('canvas', {
          ref: canvasRef,
          className: 'mh-pet',
          'data-testid': 'magic-pet',
          role: 'img',
          'aria-label': T('pet.name') + ' · ' + T('pet.' + caption),
          onClick: poke
        }),
        h('div', { className: 'mh-petMeta' },
          h('span', { className: 'mh-petName' }, T('pet.name')),
          h('span', { className: 'mh-kicker' },
            T('pet.' + caption) + (speedName === '' ? '' : ' · ' + T('speed.' + speedName)))),
        h('button', {
          type: 'button',
          className: 'mh-petSize',
          'aria-label': props.size === 'large' ? T('pet.shrink') : T('pet.enlarge'),
          onClick: props.onSize
        }, props.size === 'large' ? T('pet.shrink') : T('pet.enlarge')))
    }

    // ── printer card ───────────────────────────────────────────────────────
    /** The device page: a read-only console over the printer's LAN telemetry. */
    function PrinterCard(props) {
      var printer = props.printer
      var view = printer.view
      var config = view && view.config ? view.config : null
      var [editing, setEditing] = useState(false)
      var [form, setForm] = useState({ host: '', serial: '', code: '' })
      var [localProblem, setLocalProblem] = useState('')
      var showForm = config === null || editing
      var linkState = view && view.link ? view.link.state : 'unconfigured'
      var linkDetail = view && view.link ? view.link.detail : ''
      var print = view ? view.print : null

      var submit = function () {
        var serial = form.serial.trim().toUpperCase()
        var reuseCode = config && config.hasCode && serial === config.serial
        if (!form.host.trim() || !serial || (!reuseCode && !form.code.trim())) {
          setLocalProblem(T('printerInvalid'))
          return
        }
        setLocalProblem('')
        void printer.post({ host: form.host, serial: form.serial, accessCode: form.code }).then(function (saved) {
          if (!saved) return
          setEditing(false)
          setForm({ host: '', serial: '', code: '' })
        })
      }

      var field = function (key, label, placeholder, kind) {
        return h('label', { className: 'mh-field' },
          h(Kicker, null, label),
          h('input', {
            className: 'mh-input mh-inputConsole',
            type: kind || 'text',
            inputMode: key === 'host' ? 'decimal' : undefined,
            placeholder: placeholder,
            value: form[key],
            onChange: function (event) {
              var value = event.target.value
              setForm(function (current) {
                var next = Object.assign({}, current)
                next[key] = value
                return next
              })
            }
          }))
      }

      if (showForm) {
        return h('section', { className: 'mh-console mh-device' },
          h('div', { className: 'mh-consoleHead' },
            h(Kicker, null, T('printer.console')),
            h('span', { className: 'mh-dot', 'data-on': 'false' }),
            h('span', { className: 'mh-consoleState' }, T('link.' + linkState))),
          printer.problem ? h('p', { className: 'mh-consoleHint mh-consoleWarn', role: 'alert' }, printer.problem) : null,
          localProblem ? h('p', { className: 'mh-consoleHint mh-consoleWarn', role: 'alert' }, localProblem) : null,
          h('div', { className: 'mh-form mh-formConsole' },
            field('host', T('printerHost'), T('printerHostPh')),
            field('serial', T('printerSerial'), T('printerSerialPh')),
            field('code', T('printerCode'), T(config && config.hasCode && form.serial.trim().toUpperCase() === config.serial
              ? 'printerCodeSaved' : 'printerCodePh'), 'password')),
          h('div', { className: 'mh-cardActions' },
            h(Button, { variant: 'primary', disabled: printer.busy, onClick: submit }, T('printerSave')),
            config !== null ? h(Button, { onClick: function () { setEditing(false) } }, T('printerCancel')) : null),
          h('p', { className: 'mh-consoleHint' }, T('printerSetup')),
          h('p', { className: 'mh-consoleFootNote' }, T('printer.source')))
      }

      var tempRow = print === null
        ? null
        : h('div', { className: 'mh-temps' },
          h(TempBar, { label: T('printerNozzle'), value: print.nozzle, target: print.nozzleTarget }),
          h(TempBar, { label: T('printerBed'), value: print.bed, target: print.bedTarget }),
          h(TempBar, { label: T('printerChamber'), value: print.chamber, target: null }))

      return h('section', { className: 'mh-console mh-device' },
        h('div', { className: 'mh-consoleHead' },
          h(Kicker, null, T('printer.console')),
          h('span', { className: 'mh-dot', 'data-on': linkState === 'connected' ? 'true' : 'false' }),
          h('span', { className: 'mh-consoleState' }, T('link.' + linkState)),
          h('span', { className: 'mh-spacer' }),
          h('span', { className: 'mh-consoleHost mh-num' }, config.host + ' · ' + config.serial)),
        printer.problem ? h('p', { className: 'mh-consoleHint mh-consoleWarn', role: 'alert' }, printer.problem) : null,
        linkState !== 'connected' && linkDetail !== ''
          ? h('p', { className: 'mh-consoleHint' }, linkDetail)
          : null,
        print === null
          ? h('div', { className: 'mh-deviceBody' },
            h('p', { className: 'mh-consoleHint' }, T('printerWaiting')))
          : h('div', { className: 'mh-deviceBody' },
            h(Ring, {
              value: typeof print.progress === 'number' ? print.progress : 0,
              label: T('printer.ring'),
              caption: T('state.' + (print.state || 'unknown'))
            }),
            h('div', { className: 'mh-deviceInfo' },
              h(Kicker, null, T('printerJob')),
              h('div', { className: 'mh-deviceJob' }, print.job || T('printer.noJob')),
              h('div', { className: 'mh-hudRow' },
                h(Metric, {
                  label: T('printerDiameter'),
                  value: print.nozzleDiameter != null ? String(print.nozzleDiameter) : T('printerDiameterUnknown'),
                  unit: print.nozzleDiameter != null ? 'mm' : undefined
                }),
                h(Metric, {
                  label: T('printerLayer'),
                  value: typeof print.layer === 'number' ? print.layer + '/' + (typeof print.layers === 'number' ? print.layers : '–') : '—'
                }),
                h(Metric, {
                  label: T('printerRemaining'),
                  value: typeof print.remainingMinutes === 'number' ? String(print.remainingMinutes) : '—',
                  unit: T('printerMinute')
                }),
                h(Metric, {
                  label: T('printerReports'),
                  value: String(view.reports || 0)
                })),
              print.error > 0 ? h('p', { className: 'mh-consoleHint mh-consoleWarn' }, 'E' + print.error) : null),
            tempRow),
        h('div', { className: 'mh-consoleFoot' },
          h('span', { className: 'mh-consoleFootNote' }, T('printer.source')),
          h('span', { className: 'mh-spacer' }),
          h(Button, { onClick: function () { void printer.post({ action: 'reconnect' }) } }, T('printerReconnect')),
          h(Button, { onClick: function () { void printer.post({ action: 'disconnect' }) } }, T('printerDisconnect')),
          h(Button, { onClick: function () {
            setLocalProblem('')
            setForm({ host: config.host, serial: config.serial, code: '' })
            setEditing(true)
          } }, T('printerEdit'))))
    }

    // ── the panel ─────────────────────────────────────────────────────────
    function Panel() {
      var workshop = useWorkshop()
      var printer = usePrinter()
      var [spin, setSpin] = useState(null)
      var [page, setPage] = useState(storedPage())
      var [description, setDescription] = useState('')
      var [level, setLevel] = useState(0)
      var [ai, setAi] = useState({ phase: 'idle', spec: null, source: '', error: '', selected: 0, forId: null, adjusting: false, adjustError: '', adjustDone: false })
      var [petSize, setPetSize] = useState('normal')
      var scrollRef = useRef(null)
      var lastIdea = useRef(null)
      var modelRuns = useRef(new Map())
      var geometry = useGeometry(page === 'design' && ai.spec ? ai.spec.parts : null)
      var state = workshop.state
      var projects = state && Array.isArray(state.projects) ? state.projects : []
      var activeId = state && state.activeId ? state.activeId : null
      var active = null
      for (var index = 0; index < projects.length; index += 1) {
        if (projects[index].id === activeId) active = projects[index]
      }
      var stars = state ? (state.stars || 0) : 0
      var checks = state && state.checks ? state.checks : {}
      var checkedCount = CHECK_KEYS.filter(function (key) { return checks[key] === true }).length
      var cards = workshop.ideas && Array.isArray(workshop.ideas.cards) ? workshop.ideas.cards : []
      var printerLink = printer.view && printer.view.link ? printer.view.link.state : 'unconfigured'
      var livePrint = printer.view && printer.view.link && printer.view.link.state === 'connected' ? printer.view.print : null
      var doneProjects = projects.filter(function (project) { return project.status === 'done' })

      var navigate = function (next) {
        rememberPage(next)
        setPage(next)
      }

      useEffect(function () {
        if (page === 'design' && scrollRef.current) scrollRef.current.scrollTop = 0
      }, [page])

      var doSpin = function () {
        var spins = (workshop.ideas && workshop.ideas.spins) || null
        if (!spins || !Array.isArray(spins.subject) || spins.subject.length === 0) return
        var pick = function (list) { return list[Math.floor(Math.random() * list.length)] }
        setSpin({ subject: pick(spins.subject), verb: pick(spins.verb), twist: pick(spins.twist) })
      }

      useEffect(function () {
        if (spin === null && workshop.status === 'ready') doSpin()
      }, [workshop.status])

      var tellAi = function (prompt) {
        var outcome = openChat(prompt)
        workshop.flash(outcome === 'opened' ? T('aiOpened') : outcome === 'copied' ? T('aiCopied') : T('aiFailed'))
      }

      var addProject = function (source) {
        var now = new Date().toISOString()
        var id = newId('p')
        workshop.commit(function (current) {
          return {
            activeId: id,
            projects: (current.projects || []).concat([{
              id: id,
              title: source.title,
              emoji: source.emoji || '🧩',
              note: source.note || '',
              size: source.size || null,
              ideaId: source.ideaId || null,
              // A card that ships a suggested size already starts in Design.
              status: source.size ? 'design' : 'idea',
              createdAt: now,
              doneAt: null
            }])
          }
        })
        workshop.flash(T('ideaSaved'))
        return id
      }

      var applySize = function (design) {
        if (!validDesignSize(design)) return
        var size = { shape: design.shape, w: design.w, d: design.d, h: design.h }
        var now = new Date().toISOString()
        var created = newId('p')
        workshop.commit(function (current) {
          var list = current.projects || []
          var target = list.find(function (project) { return project.id === current.activeId })
          if (target) {
            return {
              projects: list.map(function (project) {
                return project.id === target.id
                  ? Object.assign({}, project, { size: size, status: project.status === 'idea' ? 'design' : project.status })
                  : project
              })
            }
          }
          return {
            activeId: created,
            projects: list.concat([{
              id: created,
              title: designTitle(design),
              emoji: '📐',
              note: T('view3dSolid') + ' ' + estimateVolume(design).toFixed(1) + ' cm³',
              size: size,
              status: 'design',
              createdAt: now,
              doneAt: null
            }])
          }
        })
        workshop.flash(T('sizeSaved'))
      }

      /** One AI design run: create/activate the project, then ask the host to model it. */
      var startModel = function (idea, existingId) {
        var id = existingId || addProject({
          title: idea.title,
          emoji: idea.emoji || '✨',
          note: idea.tag || '',
          ideaId: idea.ideaId || null,
          size: idea.size || null
        })
        var run = {}
        modelRuns.current.set(id, run)
        lastIdea.current = { idea: idea, projectId: id }
        navigate('design')
        setAi({ phase: 'thinking', spec: null, source: '', error: '', selected: 0, forId: id })
        fetch(DESIGN_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            idea: {
              id: idea.ideaId || '',
              title: idea.title,
              tag: idea.tag || '',
              steps: idea.steps || []
            },
            size: idea.size || null
          })
        }).then(readJson).then(function (answer) {
          if (run !== modelRuns.current.get(id)) return
          if (!answer || !answer.spec) throw new Error(answer && answer.error || T('aiFailed'))
          setAi(function (current) {
            return current.forId === id ? { phase: 'building', spec: answer.spec, source: answer.source || 'local',
              error: answer.error || '', selected: 0, forId: id } : current
          })
          workshop.commit(function (current) {
            var list = current.projects || []
            return {
              projects: list.map(function (project) {
                return project.id === id
                  ? Object.assign({}, project, {
                    title: idea.ideaId === 'freeform' ? answer.spec.name : project.title,
                    spec: answer.spec,
                    specSource: answer.source === 'model' ? 'model' : 'local',
                    status: project.status === 'idea' ? 'design' : project.status
                  })
                  : project
              })
            }
          })
        }).catch(function (error) {
          if (run !== modelRuns.current.get(id)) return
          setAi(function (current) {
            return current.forId === id ? { phase: 'error', spec: null, source: '',
              error: error && error.message ? error.message : String(error), selected: 0, forId: id } : current
          })
        }).finally(function () {
          if (modelRuns.current.get(id) === run) modelRuns.current.delete(id)
        })
      }

      /** Ask for another take on the project that is open, from anywhere. */
      var reroll = function () {
        var remembered = lastIdea.current
        if (remembered && remembered.idea && remembered.projectId === activeId) {
          void startModel(remembered.idea, remembered.projectId || null)
          return
        }
        if (!active) return
        var book = workshop.ideas && Array.isArray(workshop.ideas.cards) ? workshop.ideas.cards : []
        var card = null
        for (var index = 0; index < book.length; index += 1) {
          if (book[index].id === active.ideaId) { card = book[index]; break }
        }
        void startModel({
          title: active.title,
          tag: active.note || '',
          steps: card ? (cardText(card).steps || []) : [],
          emoji: active.emoji || '✨',
          ideaId: active.ideaId || null,
          size: active.size || null
        }, active.id)
      }

      /** Recolour or rematerial one part, and keep the stored copy in step. */
      var patchSpec = function (change) {
        var current = ai.spec
        if (current === null) return
        var next = change(current)
        setAi(Object.assign({}, ai, { spec: next }))
        workshop.commit(function (board) {
          var list = board.projects || []
          return {
            projects: list.map(function (project) {
              return project.id === ai.forId ? Object.assign({}, project, { spec: next }) : project
            })
          }
        })
      }

      /** Adjust the current spec by a natural-language instruction. */
      var adjustSpec = function (instruction) {
        if (!ai.spec || ai.adjusting) return
        setAi(Object.assign({}, ai, { adjusting: true, adjustError: '', adjustDone: false }))
        fetch(ADJUST_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ spec: ai.spec, instruction: instruction })
        }).then(readJson).then(function (answer) {
          if (answer && answer.error) throw new Error(answer.error)
          if (!answer || !answer.spec) throw new Error(T('aiAdjustError'))
          var next = answer.spec
          setAi(function (current) {
            return Object.assign({}, current, {
              spec: next,
              source: answer.source === 'model' ? 'model' : current.source,
              adjusting: false,
              adjustError: answer.error || '',
              adjustDone: !answer.error
            })
          })
          workshop.commit(function (board) {
            var list = board.projects || []
            return {
              projects: list.map(function (project) {
                return project.id === ai.forId
                  ? Object.assign({}, project, { spec: next, specSource: answer.source === 'model' ? 'model' : project.specSource })
                  : project
              })
            }
          })
        }).catch(function (error) {
          setAi(function (current) {
            return Object.assign({}, current, {
              adjusting: false,
              adjustError: error && error.message ? error.message : T('aiAdjustError'),
              adjustDone: false
            })
          })
        })
      }

      var setActive = function (id) {
        workshop.commit(function () { return { activeId: id } })
      }

      var setStage = function (id, stage) {
        workshop.commit(function (current) {
          var target = (current.projects || []).find(function (project) { return project.id === id })
          var becameDone = stage === 'done' && target && target.status !== 'done'
          return {
            stars: (current.stars || 0) + (becameDone ? 1 : 0),
            projects: (current.projects || []).map(function (project) {
              return project.id === id
                ? Object.assign({}, project, { status: stage, doneAt: becameDone ? new Date().toISOString() : project.doneAt })
                : project
            })
          }
        })
      }

      // A project that already carries a model shows it — but never over a run
      // that has just produced a fresh one for the same project.
      useEffect(function () {
        var storedSpec = active && active.spec ? active.spec : null
        setAi(function (current) {
          if (current.forId === activeId) return current
          return storedSpec === null
            ? { phase: 'idle', spec: null, source: '', error: '', selected: 0, forId: activeId }
            : {
              phase: 'done',
              spec: storedSpec,
              source: active && active.specSource === 'model' ? 'model' : 'stored',
              error: '',
              selected: 0,
              forId: activeId
            }
        })
      }, [activeId])

      var removeProject = function (id) {
        workshop.commit(function (current) {
          return {
            activeId: current.activeId === id ? null : current.activeId,
            projects: (current.projects || []).filter(function (project) { return project.id !== id })
          }
        })
      }

      var toggleCheck = function (key) {
        workshop.commit(function (current) {
          var next = Object.assign({}, current.checks || {})
          next[key] = next[key] !== true
          return { checks: next }
        })
      }

      var resetChecks = function () {
        workshop.commit(function () {
          var next = {}
          CHECK_KEYS.forEach(function (key) { next[key] = false })
          return { checks: next }
        })
      }

      var done = {
        overview: false,
        ideas: projects.length > 0,
        design: Boolean(active && active.size),
        projects: Boolean(active) && checkedCount === CHECK_KEYS.length,
        printer: printerLink === 'connected'
      }
      var order = ['ideas', 'design', 'projects', 'printer']
      var nextPage = 'printer'
      for (var stepIndex = 0; stepIndex < order.length; stepIndex += 1) {
        if (!done[order[stepIndex]]) { nextPage = order[stepIndex]; break }
      }
      var nextHint = { ideas: 'flow1', design: 'flow2', projects: 'flow3', printer: 'flow4' }[nextPage]

      var stat = function (label, value, accent) {
        return h('div', { className: 'mh-stat', 'data-accent': accent === true ? 'true' : undefined },
          h(Kicker, null, label),
          h('span', { className: 'mh-statValue' }, h('span', { className: 'mh-num' }, String(value))))
      }

      var overviewPage = function () {
        return h('div', { className: 'mh-stack' },
          h('div', { className: 'mh-stats' },
            stat(T('overview.stars'), stars, true),
            stat(T('overview.projects'), projects.length),
            stat(T('overview.done'), doneProjects.length),
            stat(T('printer.layer'), livePrint && typeof livePrint.layer === 'number' ? livePrint.layer + '/' + (livePrint.layers || '–') : '—')),
          h('div', { className: 'mh-grid2' },
            h('section', { className: 'mh-hero', 'data-big': petSize === 'large' ? 'true' : 'false' },
              h('div', { className: 'mh-heroMain' },
              h('div', { className: 'mh-heroHead' },
                h(Kicker, null, T('overview.nowHeading')),
                active ? h('span', { className: 'mh-pill', 'data-state': active.status }, T('stage.' + active.status)) : null),
              h('h2', { className: 'mh-heroTitle' }, active ? active.title : T('overview.noActive')),
              active
                ? h('p', { className: 'mh-heroMeta' },
                  h(Kicker, null, T('overview.size')),
                  h('span', null, sizeLabel(active.size) || T('overview.noSize')))
                : null,
              active && active.note ? h('p', { className: 'mh-heroNote' }, active.note) : null,
              h('div', { className: 'mh-cardActions' },
                h(Button, { variant: 'primary', onClick: function () { navigate('design') } }, T('overview.goDesign')),
                h(Button, { onClick: function () { navigate('projects') } }, T('overview.goQueue')))),
              h(Pet, {
                print: livePrint,
                reports: printer.view ? printer.view.reports : 0,
                size: petSize,
                onSize: function () { setPetSize(petSize === 'large' ? 'normal' : 'large') }
              })),
            h('section', { className: 'mh-console mh-deviceMini' },
              h('div', { className: 'mh-consoleHead' },
                h(Kicker, null, T('overview.device')),
                h('span', { className: 'mh-dot', 'data-on': printerLink === 'connected' ? 'true' : 'false' }),
                h('span', { className: 'mh-consoleState' }, T('link.' + printerLink))),
              livePrint && typeof livePrint.progress === 'number'
                ? h('div', { className: 'mh-deviceBody' },
                  h(Ring, {
                    value: livePrint.progress,
                    label: T('printer.ring'),
                    caption: T('state.' + (livePrint.state || 'unknown'))
                  }),
                  h('div', { className: 'mh-deviceInfo' },
                    h('div', { className: 'mh-deviceJob' }, livePrint.job || T('printer.noJob')),
                    h('div', { className: 'mh-hudRow' },
                      h(Metric, { label: T('printerNozzle'), value: livePrint.nozzle === null ? '—' : String(Math.round(livePrint.nozzle)), unit: '℃' }),
                      h(Metric, { label: T('printerBed'), value: livePrint.bed === null ? '—' : String(Math.round(livePrint.bed)), unit: '℃' }))))
                : h('div', { className: 'mh-deviceBody' },
                  h('p', { className: 'mh-consoleHint' }, printerLink === 'connected' ? T('printerWaiting') : T('overview.noPrinter')),
                  h(Button, { onClick: function () { navigate('printer') } }, T('overview.connect')))),
            h('section', { className: 'mh-card' },
              h('div', { className: 'mh-blockHead' },
                h(Kicker, null, T('overview.nextHeading')),
                h('span', { className: 'mh-hint' }, T('page.' + nextPage))),
              h('p', { className: 'mh-nextText' }, T(nextHint + '.hint')),
              h('div', { className: 'mh-cardActions' },
                h(Button, { variant: 'primary', onClick: function () { navigate(nextPage) } }, T('overview.next') + ' ' + T('page.' + nextPage)))),
            h('section', { className: 'mh-card' },
              h('div', { className: 'mh-blockHead' }, h(Kicker, null, T('overview.recent'))),
              doneProjects.length === 0
                ? h('p', { className: 'mh-hint' }, T('overview.recentEmpty'))
                : h('ul', { className: 'mh-doneList' }, doneProjects.slice(-3).reverse().map(function (project) {
                  return h('li', { key: project.id, className: 'mh-doneRow' },
                    h('span', { className: 'mh-emoji', 'aria-hidden': true }, project.emoji || '🧩'),
                    h('span', { className: 'mh-doneTitle' }, project.title),
                    h('span', { className: 'mh-hint mh-num' }, project.doneAt ? String(project.doneAt).slice(0, 10) : ''))
                })))))
      }

      var ideasPage = function () {
        var filtered = level === 0 ? cards : cards.filter(function (card) { return card.level === level })
        return h('div', { className: 'mh-stack' },
          h('section', { className: 'mh-card' },
            h('h2', { className: 'mh-h2' }, h('label', { htmlFor: 'mh-description' }, T('free.heading'))),
            h('div', { className: 'mh-cardActions' },
              h('textarea', { id: 'mh-description', className: 'mh-input', rows: 2, maxLength: 400,
                value: description, placeholder: T('free.example'),
                onChange: function (event) { setDescription(event.target.value) } }),
              h(Button, { onClick: function () { setDescription(T('free.example')) } }, T('free.try')),
              h(Button, { variant: 'primary', disabled: !description.trim(), onClick: function () {
                var prompt = description.trim()
                if (prompt) startModel({ ideaId: 'freeform', title: prompt.slice(0, 32), tag: prompt })
              } }, T('free.create')))),
          h(SpinCard, {
            spin: spin,
            onSpin: doSpin,
            onAsk: function () {
              if (!spin) return
              void startModel({
                title: spin.subject + '·' + spin.verb,
                tag: '转盘抽到：' + spin.subject + ' / ' + spin.verb + ' / ' + spin.twist,
                steps: [],
                emoji: '✨',
                size: null
              })
            }
          }),
          h('div', { className: 'mh-blockHead' },
            h('h2', { className: 'mh-h2' }, T('ideasHeading')),
            h('span', { className: 'mh-hint' }, T('ideasHint'))),
          h('div', { className: 'mh-chips' }, h(Kicker, null, T('ideas.filter')), [0, 1, 2, 3].map(function (value) {
            return h('button', {
              key: value,
              type: 'button',
              className: 'mh-filter',
              'aria-pressed': level === value,
              onClick: function () { setLevel(value) }
            }, value === 0 ? T('ideas.all') : '●'.repeat(value))
          })),
          filtered.length === 0
            ? h('p', { className: 'mh-hint' }, T('emptyIdea'))
            : h('div', { className: 'mh-grid' }, filtered.map(function (card) {
              return h(IdeaCard, {
                key: card.id,
                card: card,
                onAdd: function (item) {
                  var text = cardText(item)
                  addProject({
                    title: text.title,
                    emoji: item.emoji,
                    note: text.tag,
                    ideaId: item.id,
                    size: item.size || null
                  })
                  navigate('design')
                },
                onModel: function (item) {
                  var text = cardText(item)
                  void startModel({
                    title: text.title,
                    tag: text.tag,
                    steps: text.steps || [],
                    emoji: item.emoji,
                    ideaId: item.id,
                    size: item.size || null
                  })
                }
              })
            })))
      }

      var designPage = function () {
        var activeCard = null
        if (active && active.ideaId) {
          for (var cardIndex = 0; cardIndex < cards.length; cardIndex += 1) {
            if (cards[cardIndex].id === active.ideaId) activeCard = cards[cardIndex]
          }
        }
        return h('div', { className: 'mh-stack' },
          h('div', { className: 'mh-context' },
            h(Kicker, null, T('overview.nowHeading')),
            active ? h('b', null, active.title) : h('span', { className: 'mh-hint' }, T('overview.noActive')),
            active ? h('span', { className: 'mh-pill', 'data-state': active.status }, T('stage.' + active.status)) : null,
            h(Button, { onClick: function () { navigate('projects') } }, T('overview.goQueue'))),
          activeCard === null
            ? null
            : h('section', { className: 'mh-card mh-brief' },
              h('div', { className: 'mh-briefHead' },
                h('span', { className: 'mh-emoji', 'aria-hidden': true }, activeCard.emoji),
                h('div', { className: 'mh-briefTitle' },
                  h(Kicker, null, T('design.fromIdea')),
                  h('b', null, cardText(activeCard).title)),
                h(Button, { variant: 'primary', disabled: ai.phase === 'thinking' || ai.phase === 'building',
                  onClick: reroll }, T('aiModel'))),
              h('p', { className: 'mh-hint' }, cardText(activeCard).tag),
              h('ol', { className: 'mh-steps' }, (cardText(activeCard).steps || []).map(function (step, stepAt) {
                return h('li', { key: stepAt }, step)
              })),
              h('p', { className: 'mh-hint mh-briefNote' }, T('design.ideaHint'))),
          ai.phase === 'idle'
            ? null
            : h(AiPanel, {
              ai: ai,
              geometry: geometry,
              nozzleDiameter: livePrint && livePrint.nozzleDiameter,
              onSelect: function (index) { setAi(Object.assign({}, ai, { selected: index })) },
              onLabel: function (label) {
                patchSpec(function (spec) { return Object.assign({}, spec, { parts: spec.parts.map(function (p,i) {
                  return i === 0 ? Object.assign({}, p, { label: label }) : p
                }) }) })
              },
              onColour: function (hex) {
                var selected = ai.selected || 0
                patchSpec(function (spec) {
                  return Object.assign({}, spec, {
                    parts: spec.parts.map(function (part, index) {
                      return index === selected ? Object.assign({}, part, { color: hex }) : part
                    })
                  })
                })
              },
              onMaterial: function (material) {
                patchSpec(function (spec) { return Object.assign({}, spec, { material: material }) })
              },
              onDownload: function () {
                if (ai.spec && geometry.mesh) download3mf(ai.spec.name, geometry.mesh)
              },
              onDownloadStl: function () {
                if (ai.spec && geometry.mesh) downloadStl(ai.spec.name, geometry.mesh)
              },
              onSave: function () { workshop.flash(T('aiSaved')) },
              onReroll: reroll,
              onManual: function () {
                modelRuns.current.delete(activeId)
                setAi({ phase: 'idle', spec: null, source: '', error: '', selected: 0, forId: activeId })
              },
              onRetry: reroll,
              onAdjust: adjustSpec,
              adjusting: ai.adjusting,
              adjustError: ai.adjustError,
              adjustDone: ai.adjustDone
            }),
          active && active.ideaId === 'freeform' && !ai.spec && ai.phase !== 'idle' ? null : h(Model3DCard, {
            active: active,
            activeId: activeId,
            spec: ai.spec,
            geometry: geometry,
            phase: ai.phase,
            onBuilt: function () {
              setAi(function (current) { return Object.assign({}, current, { phase: 'done' }) })
            },
            progress: livePrint && livePrint.state === 'running' && typeof livePrint.progress === 'number'
              ? livePrint.progress
              : null,
            onAdd: applySize,
            onAsk: activeCard ? null : function (design) {
              void startModel({
                title: designTitle(design),
                tag: '孩子自己设的尺寸：' + sizeLabel(design),
                steps: [],
                emoji: '📐',
                size: design
              })
            }
          }))
      }

      var projectsPage = function () {
        return h('div', { className: 'mh-stack' },
          h('div', { className: 'mh-blockHead' },
            h('h2', { className: 'mh-h2' }, T('boardHeading')),
            h('span', { className: 'mh-hint' }, T('boardHint'))),
          state === null
            ? h('p', { className: 'mh-hint' }, T('loading'))
            : h(BoardCard, {
              state: state,
              onAdd: addProject,
              onActivate: setActive,
              onStage: setStage,
              onRemove: removeProject
            }),
          h(CommunityLibrary),
          h('div', { className: 'mh-blockHead' },
            h('h2', { className: 'mh-h2' }, T('checkHeading')),
            h('span', { className: 'mh-hint' }, T('checkHint'))),
          state === null ? null : h(ChecklistCard, { state: state, onToggle: toggleCheck, onReset: resetChecks }),
          h('div', { className: 'mh-card mh-tips' },
            h(Kicker, null, T('safetyHeading')),
            h('ul', { className: 'mh-safety' }, ['safety1', 'safety2', 'safety3', 'safety4'].map(function (key) {
              return h('li', { key: key }, T(key))
            }))))
      }

      var printerPage = function () {
        return h('div', { className: 'mh-stack' }, h(PrinterCard, { printer: printer }))
      }

      var content = page === 'ideas' ? ideasPage()
        : page === 'design' ? designPage()
          : page === 'projects' ? projectsPage()
            : page === 'printer' ? printerPage()
              : overviewPage()

      return h('div', { className: 'mh-root' },
        h('style', null, STYLE),
        h('header', { className: 'mh-head' },
          h('div', { className: 'mh-titleRow' },
            h('span', { className: 'mh-brandMark' }, h(PanelIcon, { size: 22 })),
            h('h1', null, T('title')),
            h('span', { className: 'mh-starBadge' }, T('star') + ' ' + stars + ' ' + T('stars')),
            h('span', { className: 'mh-spacer' }),
            h(Button, { onClick: workshop.load }, T('refresh'))),
          h('p', { className: 'mh-sub' }, T('sub'))),
        h(Nav, { page: page, done: done, onNavigate: navigate }),
        h('div', { className: 'mh-scroll', ref: scrollRef },
          h('div', { className: 'mh-inner' },
            workshop.problem ? h('p', { className: 'mh-banner', role: 'alert' },
              workshop.problem + ' ',
              h('button', { type: 'button', className: 'mh-link', onClick: workshop.load }, T('retry'))) : null,
            workshop.notice ? h('p', { className: 'mh-banner mh-bannerOk', role: 'status' }, workshop.notice) : null,
            workshop.status === 'loading' && state === null
              ? h('p', { className: 'mh-hint' }, T('loading'))
              : null,
            content,
            h('p', { className: 'mh-foot' }, T('foot')))))
    }

    // ── sidebar entry icon ────────────────────────────────────────────────
    function PanelIcon(props) {
      var size = Number(props && props.size) || 16
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block' }
      },
      h('path', { d: 'M3 10.6 12 3.2l9 7.4' }),
      h('path', { d: 'M5.3 9.8V20.8h13.4V9.8' }),
      h('path', { d: 'M9.8 20.8v-5.6h4.4v5.6' }),
      h('path', { d: 'M17.6 3.4l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z' }))
    }

    var STYLE = [
      '.mh-root{--mh-base:var(--dsw-alias-bg-base,Canvas);--mh-surface:var(--dsw-alias-bg-layer-1,Canvas);--mh-surface2:var(--dsw-alias-bg-layer-2,Canvas);--mh-ink:var(--dsw-alias-label-primary,CanvasText);--mh-muted:var(--dsw-alias-label-secondary,GrayText);--mh-line:var(--dsw-alias-border-l1,light-dark(#e4e6ea,#3a3b40));--mh-line2:var(--dsw-alias-border-l2,light-dark(#d3d6db,#4a4b52));--mh-brand:var(--dsw-alias-brand-primary,Highlight);--mh-ok:var(--dsw-alias-state-success-primary,light-dark(#1a7f37,#4ac26b));--mh-warn:var(--dsw-alias-state-warn-primary,light-dark(#9a6700,#d4a72c));--mh-accent:#2f9e8f;--mh-gold:#d99a2b;--mh-console-bg:#0b1017;--mh-console-line:#1f2a38;--mh-console-line2:#26343f;--mh-console-ink:#dbe4ef;--mh-console-muted:#8395a8;--mh-console-accent:#3ddbc4;--mh-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;position:relative;height:100%;min-height:0;display:flex;flex-direction:column;background:var(--mh-base);color:var(--mh-ink);font-family:inherit;font-size:14px;line-height:1.6;box-sizing:border-box;padding-top:min(var(--dsh-frame-top-clearance,0px),28px)}',
      '.mh-root::before{content:\'\';position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(122,132,148,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(122,132,148,.08) 1px,transparent 1px);background-size:34px 34px;-webkit-mask-image:radial-gradient(ellipse 90% 60% at 50% 0%,#000 25%,transparent 80%);mask-image:radial-gradient(ellipse 90% 60% at 50% 0%,#000 25%,transparent 80%)}',
      '.mh-root>*{position:relative;z-index:1}',
      '.mh-head{flex:none;padding:24px clamp(20px,4vw,44px) 0}',
      '.mh-titleRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.mh-brandMark{display:inline-flex;color:var(--mh-brand)}',
      '.mh-titleRow h1{margin:0;font-size:20px;line-height:28px;font-weight:500;letter-spacing:.01em}',
      '.mh-sub{margin:4px 0 0;color:var(--mh-muted);font-size:12px;font-family:var(--mh-mono);letter-spacing:.02em}',
      '.mh-spacer{flex:1 1 auto}',
      '.mh-starBadge{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--mh-line);border-radius:999px;padding:2px 12px;font-size:12px;font-family:var(--mh-mono);font-variant-numeric:tabular-nums}',
      '.mh-nav{flex:none;display:flex;gap:2px;padding:10px clamp(20px,4vw,44px) 0;border-bottom:1px solid var(--mh-line);overflow-x:auto;scrollbar-width:none}',
      '.mh-nav::-webkit-scrollbar{display:none}',
      '.mh-tab{appearance:none;background:transparent;border:0;border-bottom:2px solid transparent;color:var(--mh-muted);display:inline-flex;align-items:center;gap:6px;padding:8px 12px;margin-bottom:-1px;font:inherit;font-size:13px;white-space:nowrap;cursor:pointer}',
      '.mh-tab:hover{color:var(--mh-ink)}',
      '.mh-tab[data-state=active]{color:var(--mh-ink);border-bottom-color:var(--mh-brand)}',
      '.mh-tab[data-state=active] .mh-navIcon{color:var(--mh-brand)}',
      '.mh-tabNo{font-family:var(--mh-mono);font-size:10px;opacity:.55}',
      '.mh-tabLabel{font-weight:500}',
      '.mh-tabTick{font-size:10px;color:var(--mh-ok)}',
      '.mh-navIcon{flex:none;opacity:.9}',
      '.mh-scroll{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable}',
      '.mh-inner{max-width:1040px;margin:0 auto;padding:20px clamp(20px,4vw,44px) 56px;display:flex;flex-direction:column;gap:16px}',
      '.mh-stack{display:flex;flex-direction:column;gap:18px}',
      '.mh-grid2{display:grid;gap:14px;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:start}',
      '@media(max-width:920px){.mh-grid2{grid-template-columns:minmax(0,1fr)}}',
      '.mh-kicker{font-family:var(--mh-mono);font-size:10px;line-height:14px;letter-spacing:.16em;text-transform:uppercase;color:var(--mh-muted)}',
      '.mh-num{font-family:var(--mh-mono);font-variant-numeric:tabular-nums;letter-spacing:-.01em}',
      '.mh-hint{margin:0;color:var(--mh-muted);font-size:12px}',
      '.mh-h2{margin:0;font-size:16px;line-height:22px;font-weight:500}',
      '.mh-h3{margin:0;font-size:14px;line-height:20px;font-weight:500}',
      '.mh-foot{margin:4px 0 0;color:var(--mh-muted);font-size:11px;font-family:var(--mh-mono)}',
      '.mh-card{position:relative;border:1px solid var(--mh-line);border-radius:12px;padding:14px 16px;background:var(--mh-surface)}',
      '.mh-card::before,.mh-card::after{content:\'\';position:absolute;width:9px;height:9px;border:0 solid var(--mh-line2);pointer-events:none;opacity:.9}',
      '.mh-card::before{top:5px;left:5px;border-top-width:1px;border-left-width:1px}',
      '.mh-card::after{bottom:5px;right:5px;border-bottom-width:1px;border-right-width:1px}',
      '.mh-hero{position:relative}',
      '.mh-hero::before,.mh-hero::after{content:\'\';position:absolute;width:12px;height:12px;border:0 solid var(--mh-brand);opacity:.5;pointer-events:none}',
      '.mh-hero::before{top:6px;left:6px;border-top-width:1px;border-left-width:1px}',
      '.mh-hero::after{bottom:6px;right:6px;border-bottom-width:1px;border-right-width:1px}',
      '.mh-blockHead{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;justify-content:space-between}',
      '.mh-nextText{margin:6px 0 10px;font-size:13px}',
      '.mh-context{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px}',
      '.mh-tips{display:flex;flex-direction:column;gap:10px}',
      '.mh-btn{appearance:none;border:1px solid var(--mh-line2);border-radius:8px;background:var(--mh-surface);color:var(--mh-ink);padding:5px 11px;font:inherit;font-size:13px;line-height:20px;cursor:pointer}',
      '.mh-btn:hover:enabled{background:var(--mh-btn-hover,var(--mh-surface2))}',
      '.mh-btn:disabled{opacity:.45;cursor:default}',
      '.mh-btn[data-variant=primary]{--mh-btn-hover:var(--dsw-alias-button-primary-hover,var(--mh-brand));background:var(--mh-brand);border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff)}',
      '.mh-btn:focus-visible,.mh-stage:focus-visible,.mh-iconBtn:focus-visible,.mh-input:focus-visible,.mh-tab:focus-visible,.mh-filter:focus-visible{outline:2px solid var(--mh-brand);outline-offset:2px}',
      '.mh-addRow{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}',
      '.mh-input{flex:1 1 220px;min-width:0;border:1px solid var(--mh-line2);border-radius:8px;background:var(--mh-base);color:var(--mh-ink);padding:5px 10px;font:inherit;font-size:13px;line-height:20px}',
      '.mh-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.mh-fieldInline{flex-direction:row;align-items:center;gap:6px}',
      '.mh-number{width:76px;border:1px solid var(--mh-line2);border-radius:8px;background:var(--mh-base);color:var(--mh-ink);padding:4px 8px;font:inherit;font-size:13px;font-family:var(--mh-mono)}',
      '.mh-unit{color:var(--mh-muted);font-size:11px;font-family:var(--mh-mono)}',
      '.mh-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;align-items:end}',
      '.mh-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--mh-line2);border-radius:999px;padding:1px 10px;font-size:11px;font-family:var(--mh-mono);letter-spacing:.04em}',
      '.mh-pill[data-state=connected],.mh-pill[data-state=done]{border-color:var(--mh-ok);color:var(--mh-ok)}',
      '.mh-pill[data-state=printing]{border-color:var(--mh-brand);color:var(--mh-brand)}',
      '.mh-pill[data-state=retrying],.mh-pill[data-state=failed]{border-color:var(--mh-warn);color:var(--mh-warn)}',
      '.mh-chips{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
      '.mh-chip{border:1px solid var(--mh-line);border-radius:999px;background:var(--mh-surface);padding:4px 12px;font-size:13px}',
      '.mh-filter{appearance:none;border:1px solid var(--mh-line2);background:var(--mh-surface);color:var(--mh-muted);border-radius:999px;padding:3px 12px;font:inherit;font-size:12px;line-height:18px;letter-spacing:.06em;cursor:pointer}',
      '.mh-filter[aria-pressed=true]{color:var(--mh-ink);border-color:var(--mh-brand);box-shadow:inset 0 0 0 1px var(--mh-brand)}',
      '.mh-level{color:var(--mh-brand);letter-spacing:1px}',
      '.mh-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}',
      '.mh-stat{position:relative;border:1px solid var(--mh-line);border-radius:12px;padding:10px 12px;background:var(--mh-surface);display:flex;flex-direction:column;gap:2px;overflow:hidden}',
      '.mh-stat::after{content:\'\';position:absolute;left:0;top:0;bottom:0;width:2px;background:var(--mh-line2)}',
      '.mh-stat[data-accent=true]::after{background:var(--mh-gold)}',
      '.mh-statValue{font-size:22px;line-height:1.2;font-weight:600}',
      '.mh-hero{border:1px solid var(--mh-line);border-radius:14px;padding:16px;background:linear-gradient(180deg,var(--mh-surface2),var(--mh-surface));display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;align-items:center}',
      '@media(max-width:820px){.mh-hero{grid-template-columns:minmax(0,1fr)}}',
      '.mh-hero[data-big=true]{grid-template-columns:minmax(0,1fr)}',
      '.mh-hero[data-big=true] .mh-petCard{border-left:0;border-top:1px solid var(--mh-line);padding:14px 0 0}',
      '.mh-heroMain{display:flex;flex-direction:column;gap:8px;min-width:0}',
      '.mh-petCard{display:flex;flex-direction:column;align-items:center;gap:6px;border-left:1px solid var(--mh-line);padding-left:16px}',
      '@media(max-width:820px){.mh-petCard{border-left:0;border-top:1px solid var(--mh-line);padding:12px 0 0;flex-direction:row;gap:12px;justify-content:center}}',
      '.mh-pet{display:block;cursor:pointer;touch-action:manipulation}',
      '.mh-petName{font-size:12px;font-weight:600;letter-spacing:.04em}',
      '.mh-petMeta{display:flex;flex-direction:column;align-items:center;gap:2px}',
      '.mh-petSize{appearance:none;border:1px solid var(--mh-line2);background:var(--mh-surface);color:var(--mh-muted);border-radius:999px;padding:1px 10px;font:inherit;font-size:11px;line-height:18px;cursor:pointer}',
      '.mh-petSize:hover{color:var(--mh-ink);background:var(--mh-surface2)}',
      '.mh-petCard[data-big=true] .mh-petName{font-size:14px}',
      '.mh-petCard[data-big=true]{padding-inline:8px}',
      '.mh-heroHead{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}',
      '.mh-heroTitle{margin:0;font-size:17px;line-height:25px;font-weight:600;overflow-wrap:anywhere}',
      '.mh-heroMeta{display:flex;gap:8px;align-items:baseline;margin:0;font-size:13px;color:var(--mh-muted)}',
      '.mh-heroNote{margin:0;font-size:12px;color:var(--mh-muted);overflow-wrap:anywhere}',
      '.mh-communityPreview{display:block;width:100%;max-width:600px;height:auto;margin:auto}',
      '.mh-cardActions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}',
      '.mh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}',
      '.mh-idea{display:flex;flex-direction:column;gap:4px;min-height:0}',
      '.mh-idea .mh-cardActions{margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.mh-idea .mh-cardActions>.mh-btn:nth-child(3){grid-column:1 / -1}',
      '.mh-ideaTitle{display:flex;align-items:center;gap:8px;font-weight:500;overflow-wrap:anywhere}',
      '.mh-emoji{font-size:18px;line-height:1.2}',
      '.mh-tag{margin:2px 0 0;color:var(--mh-muted);font-size:13px}',
      '.mh-meta{display:flex;gap:12px;flex-wrap:wrap;color:var(--mh-muted);font-size:11px;font-family:var(--mh-mono)}',
      '.mh-steps{margin:8px 0 0;padding-inline-start:18px;font-size:13px;display:flex;flex-direction:column;gap:4px}',
      '.mh-brief{display:flex;flex-direction:column;gap:6px;border-color:var(--mh-brand)}',
      '.mh-briefHead{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.mh-briefHead>.mh-btn{margin-inline-start:auto}',
      '.mh-briefTitle{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.mh-briefNote{margin-top:2px;font-family:var(--mh-mono)}',
      '.mh-ai{display:flex;flex-direction:column;gap:10px;border-color:var(--mh-brand)}',
      '.mh-aiHead{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.mh-aiBusy{flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap}',
      '.mh-aiSpinner{width:18px;height:18px;border-radius:50%;border:2px solid var(--mh-line2);border-top-color:var(--mh-brand);animation:mhSpin .9s linear infinite;flex:none}',
      '@keyframes mhSpin{to{transform:rotate(360deg)}}',
      '@media(prefers-reduced-motion:reduce){.mh-aiSpinner{animation:none}}',
      '.mh-aiRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.mh-adjustInput{display:flex;gap:6px;flex:1;min-width:0}',
      '.mh-adjustField{flex:1;min-width:0;border:1px solid var(--mh-line2);background:var(--mh-surface);color:var(--mh-ink);border-radius:8px;padding:5px 10px;font:inherit;font-size:13px;line-height:18px}',
      '.mh-adjustField:focus{border-color:var(--mh-brand);outline:none;box-shadow:0 0 0 1px var(--mh-brand)}',
      '.mh-adjustField::placeholder{color:var(--mh-muted);font-size:12px}',
      '.mh-partChips{display:flex;gap:8px;flex-wrap:wrap}',
      '.mh-partChip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--mh-line2);background:var(--mh-surface);border-radius:999px;padding:3px 10px;font:inherit;font-size:12px;color:var(--mh-ink);cursor:pointer}',
      '.mh-partChip:hover{background:var(--mh-surface2)}',
      '.mh-partChipActive{border-color:var(--mh-brand);box-shadow:inset 0 0 0 1px var(--mh-brand)}',
      '.mh-aiBlock{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.mh-parts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}',
      '.mh-partRow{display:flex;align-items:center;gap:8px;border:1px solid transparent;background:transparent;border-radius:8px;padding:3px 6px;font:inherit;font-size:12px;color:var(--mh-ink);cursor:pointer;text-align:start;width:100%}',
      '.mh-partRow:hover{background:var(--mh-surface2)}',
      '.mh-partRowActive{border-color:var(--mh-brand);background:var(--mh-surface2)}',
      '.mh-partName{flex:1 1 auto;text-align:start}',
      '.mh-swatch{width:12px;height:12px;border-radius:4px;border:1px solid rgba(0,0,0,.2);flex:none}',
      '.mh-swatches{display:flex;gap:6px;flex-wrap:wrap}',
      '.mh-swatchBig{width:24px;height:24px;border-radius:6px;border:2px solid transparent;cursor:pointer;padding:0}',
      '.mh-swatchActive{border-color:var(--mh-ink);box-shadow:0 0 0 2px var(--mh-brand) inset}',
      '.mh-spin{display:flex;flex-direction:column;gap:8px}',
      '.mh-spinTop{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
      '.mh-spinActions{display:flex;gap:8px;flex-wrap:wrap}',
      '.mh-empty{margin:0}',
      '.mh-rows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}',
      '.mh-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--mh-line);flex-wrap:wrap}',
      '.mh-row:first-child{border-top:0}',
      '.mh-rowActive{background:var(--mh-surface2);border-radius:8px;padding-inline:8px}',
      '.mh-rowMain{flex:1 1 160px;min-width:0;display:flex;flex-direction:column}',
      '.mh-rowTitle{overflow-wrap:anywhere}',
      '.mh-rowNote{color:var(--mh-muted);font-size:11px;font-family:var(--mh-mono);overflow-wrap:anywhere}',
      '.mh-stages{display:flex;gap:2px;flex-wrap:wrap}',
      '.mh-stage{appearance:none;border:1px solid transparent;background:transparent;color:var(--mh-muted);border-radius:6px;padding:2px 8px;font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.mh-stage[aria-pressed=true]{border-color:transparent;background:var(--mh-brand);color:var(--dsw-alias-label-primary-foreground,#fff)}',
      '.mh-stage:hover:not([aria-pressed=true]){color:var(--mh-ink)}',
      '.mh-iconBtn{appearance:none;border:1px solid transparent;background:transparent;color:var(--mh-muted);border-radius:6px;padding:2px 8px;font:inherit;font-size:13px;line-height:18px;cursor:pointer}',
      '.mh-iconBtn:hover{color:var(--mh-ink);background:var(--mh-surface2)}',
      '.mh-badge{margin-inline-start:8px;padding:0 8px;border-radius:999px;border:1px solid var(--mh-brand);color:var(--mh-brand);font-size:10px;line-height:16px;font-family:var(--mh-mono);white-space:nowrap}',
      '.mh-checkHead{display:flex;align-items:center;gap:12px;margin-bottom:8px}',
      '.mh-bar{flex:1 1 auto;height:6px;border-radius:999px;background:var(--mh-line);overflow:hidden}',
      '.mh-barFill{height:100%;background:linear-gradient(90deg,var(--mh-accent),var(--mh-brand));transition:width .2s ease}',
      '.mh-checks{display:flex;flex-direction:column;gap:4px}',
      '.mh-check{display:flex;align-items:flex-start;gap:10px;padding:4px 0;font-size:13px;cursor:pointer}',
      '.mh-check input{margin:4px 0 0;width:15px;height:15px;flex:none;accent-color:var(--mh-brand)}',
      '.mh-safety{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:13px}',
      '.mh-safety li{display:flex;gap:8px}',
      '.mh-safety li::before{content:\'·\';color:var(--mh-warn);font-weight:700}',
      '.mh-doneList{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}',
      '.mh-doneRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--mh-line);padding-top:6px}',
      '.mh-doneRow:first-child{border-top:0;padding-top:0}',
      '.mh-doneTitle{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}',
      '.mh-banner{margin:0;padding:8px 12px;border:1px solid var(--mh-line2);border-radius:8px;font-size:12px;color:var(--mh-muted);font-family:var(--mh-mono)}',
      '.mh-bannerOk{color:var(--mh-ink);border-color:var(--mh-ok)}',
      '.mh-link{appearance:none;border:0;background:none;color:var(--mh-brand);font:inherit;font-size:12px;cursor:pointer;text-decoration:underline;padding:0}',
      '.mh-3d{display:flex;flex-direction:column;gap:12px}',
      '.mh-canvasWrap{position:relative;border:1px solid var(--mh-console-line);border-radius:14px;overflow:hidden;height:540px}',
      '.mh-canvasWrap[data-expanded=true]{height:min(74vh,860px)}',
      '@media(max-width:767px){.mh-canvasWrap{height:360px}}',
      '.mh-viewport{background:radial-gradient(120% 90% at 50% 0%,#141c26 0%,#0a0e14 72%);color:var(--mh-console-ink);--mh-accent:var(--mh-console-accent)}',
      '.mh-canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab;background:transparent}',
      '.mh-vpButton{position:absolute;right:10px;bottom:10px;z-index:3;appearance:none;border:1px solid var(--mh-console-line2);background:rgba(16,22,31,.82);color:var(--mh-console-ink);border-radius:8px;padding:3px 9px;font:inherit;font-size:11px;font-family:var(--mh-mono);cursor:pointer}',
      '.mh-vpButton:hover{background:rgba(26,36,49,.9)}',
      '.mh-canvas[data-dragging=true]{cursor:grabbing}',
      '.mh-hudTop{position:absolute;top:10px;left:14px;right:14px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:2}',
      '.mh-hudBottom{position:absolute;bottom:10px;left:14px;right:14px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:2}',
      '.mh-hudTop .mh-kicker{color:var(--mh-console-muted)}',
      '.mh-hudTag{font-family:var(--mh-mono);font-size:10px;letter-spacing:.12em;color:var(--mh-console-muted)}',
      '.mh-corner{position:absolute;width:14px;height:14px;border:0 solid var(--mh-console-accent);opacity:.65;pointer-events:none;z-index:2}',
      '.mh-cornerTL{top:8px;left:8px;border-top-width:1px;border-left-width:1px}',
      '.mh-cornerTR{top:8px;right:8px;border-top-width:1px;border-right-width:1px}',
      '.mh-cornerBL{bottom:8px;left:8px;border-bottom-width:1px;border-left-width:1px}',
      '.mh-cornerBR{bottom:8px;right:8px;border-bottom-width:1px;border-right-width:1px}',
      '.mh-scanline{position:absolute;left:0;right:0;top:-140px;height:140px;background:linear-gradient(180deg,transparent,rgba(61,219,196,.07),transparent);pointer-events:none;animation:mhScan 7s linear infinite;z-index:1}',
      '.mh-3dRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.mh-seg{display:inline-flex;border:1px solid var(--mh-line2);border-radius:8px;overflow:hidden}',
      '.mh-seg button{appearance:none;border:0;background:transparent;color:var(--mh-ink);padding:4px 10px;font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.mh-seg button[aria-pressed=true]{background:var(--mh-brand);color:var(--dsw-alias-label-primary-foreground,#fff)}',
      '.mh-hud{display:flex;gap:0;flex-wrap:wrap;font-size:12px;color:var(--mh-muted);border:1px solid var(--mh-line);border-radius:10px;background:var(--mh-surface2);overflow:hidden}',
      '.mh-hud>span{padding:7px 12px;border-left:1px solid var(--mh-line);display:inline-flex;align-items:baseline;gap:4px}',
      '.mh-hud>span:first-child{border-left:0}',
      '.mh-hud b{color:var(--mh-ink);font-weight:500;font-family:var(--mh-mono)}',
      '.mh-console{--mh-accent:var(--mh-console-accent);position:relative;border:1px solid var(--mh-console-line);border-radius:14px;padding:14px 16px;background:linear-gradient(180deg,#10161f,#0b1017);color:var(--mh-console-ink);display:flex;flex-direction:column;gap:12px;overflow:hidden;box-shadow:inset 0 1px 0 rgba(61,219,196,.16)}',
      '.mh-console::before{content:\'\';position:absolute;inset:0;pointer-events:none;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.022) 0 1px,transparent 1px 3px)}',
      '.mh-console>*{position:relative;z-index:1}',
      '.mh-console .mh-kicker{color:var(--mh-console-muted)}',
      '.mh-consoleHead{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.mh-consoleState{font-size:12px;color:var(--mh-console-ink);font-family:var(--mh-mono)}',
      '.mh-consoleHost{font-size:11px;color:var(--mh-console-muted)}',
      '.mh-consoleHint{margin:0;font-size:12px;color:var(--mh-console-muted);line-height:1.6}',
      '.mh-consoleWarn{color:#f0b46a}',
      '.mh-consoleFoot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--mh-console-line);padding-top:10px}',
      '.mh-consoleFootNote{font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--mh-console-muted);font-family:var(--mh-mono)}',
      '.mh-console .mh-btn{background:#141c26;border-color:var(--mh-console-line2);color:var(--mh-console-ink)}',
      '.mh-console .mh-btn:hover:enabled{background:var(--mh-btn-hover,#1a2431)}',
      '.mh-console .mh-btn[data-variant=primary]{--mh-btn-hover:#67e3d0;background:var(--mh-console-accent);border-color:transparent;color:#06251f}',
      '.mh-inputConsole{background:#0b1017;border-color:var(--mh-console-line2);color:var(--mh-console-ink)}',
      '.mh-inputConsole::placeholder{color:#5d6b7c}',
      '.mh-formConsole{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}',
      '.mh-deviceBody{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(0,1.15fr);gap:20px;align-items:center}',
      '@media(max-width:860px){.mh-deviceBody{grid-template-columns:minmax(0,1fr);justify-items:start}}',
      '.mh-deviceMini .mh-deviceBody{display:flex;gap:14px;flex-wrap:wrap;align-items:center}',
      '.mh-deviceInfo{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:6px}',
      '.mh-deviceJob{font-size:14px;font-weight:500;overflow-wrap:anywhere}',
      '.mh-dot{width:8px;height:8px;border-radius:50%;background:#6b7686;flex:none}',
      '.mh-dot[data-on=false]{background:#6b7686;box-shadow:0 0 0 3px rgba(107,118,134,.16)}',
      '.mh-dot[data-on=true]{background:var(--mh-console-accent);box-shadow:0 0 0 3px rgba(61,219,196,.18),0 0 10px rgba(61,219,196,.55);animation:mhPulse 2.4s ease-in-out infinite}',
      '.mh-ring{width:132px;height:132px;border-radius:50%;flex:none;display:grid;place-items:center}',
      '.mh-ringInner{width:104px;height:104px;border-radius:50%;background:var(--mh-console-bg);box-shadow:inset 0 0 0 1px var(--mh-console-line);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}',
      '.mh-ringValue{font-size:26px;line-height:1;font-weight:600;color:var(--mh-console-ink);display:inline-flex;align-items:baseline}',
      '.mh-ringPct{font-size:12px;color:var(--mh-console-muted);margin-left:2px;font-family:var(--mh-mono)}',
      '.mh-ringCaption{font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--mh-console-muted);font-family:var(--mh-mono)}',
      '.mh-hudRow{display:flex;gap:20px;flex-wrap:wrap}',
      '.mh-metric{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.mh-metricLabel{font-family:var(--mh-mono);font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--mh-console-muted)}',
      '.mh-metricValue{font-size:15px;color:var(--mh-console-ink);display:inline-flex;align-items:baseline;gap:3px}',
      '.mh-metricUnit{font-size:10px;color:var(--mh-console-muted);font-family:var(--mh-mono)}',
      '.mh-temps{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:14px;flex:1 1 240px;min-width:0}',
      '.mh-temp{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.mh-tempHead{display:flex;align-items:baseline;justify-content:space-between;gap:8px}',
      '.mh-tempValue{font-size:13px;color:var(--mh-console-ink);white-space:nowrap}',
      '.mh-tempUnit{font-size:10px;color:var(--mh-console-muted);margin-left:2px}',
      '.mh-tempTrack{position:relative;height:6px;border-radius:999px;background:rgba(122,132,148,.18)}',
      '.mh-tempFill{height:100%;border-radius:999px;background:linear-gradient(90deg,#2f9e8f,#3ddbc4);transition:width .3s ease}',
      '.mh-tempTarget{position:absolute;top:-3px;width:2px;height:12px;background:var(--mh-gold);border-radius:1px;transform:translateX(-1px)}',
      '@keyframes mhPulse{0%,100%{opacity:1}50%{opacity:.45}}',
      '@keyframes mhScan{0%{transform:translateY(0)}100%{transform:translateY(620px)}}',
      '@media(prefers-reduced-motion:reduce){.mh-dot[data-on=true]{animation:none}.mh-scanline{display:none}.mh-barFill,.mh-tempFill{transition:none}}'
    ].join('\n')

    // ── plugin ────────────────────────────────────────────────────────────
    function apply(ctx) {
      host.ctx = ctx
      var locale = ctx.get ? ctx.get('locale') : null
      if (locale) {
        activeLang = detectLang(locale)
        try {
          var registerDicts = function () { return locale.register(NS, { zh: ZH, en: EN }) }
          if (typeof ctx.effect === 'function') ctx.effect(registerDicts, 'magic-house: dictionaries')
          else registerDicts()
          if (typeof locale.bind === 'function') boundT = locale.bind(NS)
          if (typeof locale.subscribe === 'function') {
            ctx.effect(function () {
              activeLang = detectLang(locale)
              return locale.subscribe(function () { activeLang = detectLang(locale) })
            }, 'magic-house: locale')
          }
        } catch (error) {
          console.warn('[magic-house] locale registration failed', error)
        }
      }
      var slots = ctx.get ? ctx.get('slots') : ctx.slots
      if (!slots || typeof slots.register !== 'function') {
        console.warn('[magic-house] slots service unavailable; the panel is not mounted')
        return
      }
      slots.inject('main', function () {
        return slots.register({ name: 'main', key: 'magic-house', locale: NS }, Panel)
      })
      slots.inject('sidebar.panellist', function () {
        return slots.register({
          name: 'sidebar.panellist',
          id: 'magic-house',
          order: 50,
          label: function () { return T('menu') },
          locale: NS
        }, PanelIcon)
      })
    }

    return { inject: ['slots', 'locale'], apply: apply }
  }
})
