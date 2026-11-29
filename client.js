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
      'menu': '3D魔法屋',
      'title': '3D魔法屋',
      'sub': '256 × 256 × 256 毫米 · 0.4 毫米喷嘴 · 常用 PLA',
      'stars': '颗星星',
      'spin': '换一个创意',
      'spinHeading': '创意转盘',
      'spinHint': '主题 + 功能 + 限制，一共可以转出几百种组合',
      'spinAi': '让 AI 帮我想',
      'ideasHeading': '灵感卡',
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
      'flowAllDone': '五步都走完了，厉害！'
    }

    var EN = {
      'menu': 'Magic house',
      'title': '3D magic house',
      'sub': '256 × 256 × 256 mm · 0.4 mm nozzle · PLA',
      'stars': 'stars',
      'spin': 'Spin again',
      'spinHeading': 'Idea spinner',
      'spinHint': 'Subject + job + limit; hundreds of combinations',
      'spinAi': 'Let the AI think with me',
      'ideasHeading': 'Idea cards',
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
      'flowAllDone': 'All five steps done. Nice work!'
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
            if (body && body.state) adopt(body.state)
            setStatus('ready')
            setProblem('')
          })
        }).catch(function () {
          setStatus('error')
          setProblem(T('savedFailed'))
          // Show the Host's copy again instead of leaving an unsaved local edit on screen.
          void load()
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
        var timer = setInterval(function () { void poll() }, 4000)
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
          if (!live.current) return
          setView(next)
          setProblem('')
        }).catch(function (error) {
          if (live.current) setProblem(error && error.message ? error.message : String(error))
        }).then(function () {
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

    function Section(props) {
      return h('section', { className: 'mh-section', id: props.id, 'data-step': props.step || undefined },
        h('div', { className: 'mh-sectionHead' },
          props.step ? h('span', { className: 'mh-stepNo', 'aria-hidden': true }, props.step) : null,
          h('h2', { className: 'mh-h2' }, props.title),
          props.hint ? h('span', { className: 'mh-hint' }, props.hint) : null),
        props.children)
    }

    /** A sub-block inside one numbered step: no number, smaller heading. */
    function Block(props) {
      return h('section', { className: 'mh-block' },
        h('div', { className: 'mh-blockHead' },
          h('h3', { className: 'mh-h3' }, props.title),
          props.hint ? h('span', { className: 'mh-hint' }, props.hint) : null),
        props.children)
    }

    /** The five-step rail: where the child is in the pipeline. */
    function StepRail(props) {
      return h('nav', { className: 'mh-rail', 'aria-label': T('flowHeading'), 'data-testid': 'mh-rail' },
        props.steps.map(function (item, index) {
          var state = item.done ? 'done' : item.id === props.current ? 'current' : 'todo'
          return h('button', {
            key: item.id,
            type: 'button',
            className: 'mh-railStep',
            'data-state': state,
            'aria-current': state === 'current' ? 'step' : undefined,
            onClick: function () { props.onJump(item.id) }
          },
          h('span', { className: 'mh-railNo' }, String(index + 1)),
          h('span', { className: 'mh-railLabel' }, item.label))
        }))
    }

    function sizeLabel(size) {
      if (!size || typeof size.w !== 'number') return ''
      return T('shape.' + size.shape) + ' ' + size.w + '×' + size.d + '×' + size.h + ' mm'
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
          }, T('addToList')),
          h(Button, {
            onClick: function () { setOpen(function (value) { return !value }) },
            'aria-expanded': open
          }, open ? T('hideSteps') : T('showSteps')),
          h(Button, {
            onClick: function () { props.onAsk(card) }
          }, T('spinAi'))),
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
            h(Button, { variant: 'primary', disabled: !spin, onClick: props.onAsk }, T('spinAi')))),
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

    function SafetyCard() {
      return h('div', { className: 'mh-card mh-safetyCard' },
        h('ul', { className: 'mh-safety' },
          ['safety1', 'safety2', 'safety3', 'safety4'].map(function (key) {
            return h('li', { key: key }, T(key))
          })))
    }

    /** Step 5: what got finished, and the star total. */
    function DoneCard(props) {
      var done = (props.projects || []).filter(function (project) { return project.status === 'done' })
      return h('div', { className: 'mh-card' },
        h('div', { className: 'mh-starRow' },
          h('span', { className: 'mh-starBig' }, T('star') + ' ' + props.stars + ' ' + T('starsBig')),
          h('span', { className: 'mh-spacer' }),
          h(Button, { onClick: function () { props.onJump('1') } }, T('doneAgain'))),
        h('h3', { className: 'mh-h3' }, T('doneHeading')),
        done.length === 0
          ? h('p', { className: 'mh-hint' }, T('doneEmpty'))
          : h('ul', { className: 'mh-doneList' }, done.slice().reverse().map(function (project) {
            return h('li', { key: project.id, className: 'mh-doneRow' },
              h('span', { className: 'mh-emoji', 'aria-hidden': true }, project.emoji || '🧩'),
              h('span', { className: 'mh-doneTitle' }, project.title),
              h('span', { className: 'mh-hint' }, project.doneAt ? String(project.doneAt).slice(0, 10) : ''))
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
      return faces
    }

    function ringParams(rx, ry) {
      var outer = Math.min(rx, ry)
      var tube = Math.max(2, outer / 2.8)
      return { tube: tube, major: Math.max(tube * 1.25, outer - tube) }
    }

    function ringMesh(h, rx, ry, major, minor) {
      var params = ringParams(rx, ry)
      var faces = []
      var rows = []
      for (var i = 0; i < major; i += 1) {
        var around = (i / major) * Math.PI * 2
        var row = []
        for (var j = 0; j < minor; j += 1) {
          var section = (j / minor) * Math.PI * 2
          var radius = params.major + params.tube * Math.cos(section)
          row.push([
            radius * Math.cos(around),
            radius * Math.sin(around),
            Math.min(h, 2 * params.tube) / 2 + params.tube * Math.sin(section)
          ])
        }
        rows.push(row)
      }
      for (var a = 0; a < major; a += 1) {
        for (var b = 0; b < minor; b += 1) {
          var aNext = (a + 1) % major
          var bNext = (b + 1) % minor
          faces.push([rows[a][b], rows[aNext][b], rows[aNext][bNext], rows[a][bNext]])
        }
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
        case 'ring': return ringMesh(h, rx, ry, 26, 10)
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
        case 'ring': {
          var params = ringParams(rx, ry)
          mm3 = 2 * Math.PI * Math.PI * params.major * params.tube * params.tube
          break
        }
        default: mm3 = design.w * design.d * design.h
      }
      return Math.max(0, mm3) / 1000
    }

    function cameraAt(state) {
      var pitch = Math.max(0.06, Math.min(1.45, state.pitch))
      var targetZ = 92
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
      for (step = -BED_HALF; step <= BED_HALF; step += 32) {
        ops.push({ kind: 'line', from: projectPoint([step, -BED_HALF, 0], camera, view), to: projectPoint([step, BED_HALF, 0], camera, view), color: 'rgba(122,132,148,0.20)', width: 1 })
        ops.push({ kind: 'line', from: projectPoint([-BED_HALF, step, 0], camera, view), to: projectPoint([BED_HALF, step, 0], camera, view), color: 'rgba(122,132,148,0.20)', width: 1 })
      }

      // The designed solid, painted back to front.
      var faces = meshFor(design)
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

      // Progress sketch: a translucent column at the printed height.
      if (options.progress !== null && options.progress !== undefined && options.progress > 0) {
        var height = Math.max(1, (design.h * Math.min(100, options.progress)) / 100)
        var ghost = boxMesh(design.w / 2, design.d / 2, height)
        var ghostOps = []
        for (var g = 0; g < ghost.length; g += 1) {
          var ghostPoints = []
          var ghostDepth = 0
          var ghostVisible = true
          for (var v = 0; v < ghost[g].length; v += 1) {
            var gp = projectPoint(ghost[g][v], camera, view)
            if (gp === null) { ghostVisible = false; break }
            ghostPoints.push([gp.x, gp.y])
            ghostDepth += gp.depth
          }
          if (!ghostVisible) continue
          ghostOps.push({ kind: 'poly', points: ghostPoints, depth: ghostDepth / ghost[g].length, fill: 'rgba(47,158,143,0.34)', stroke: 'rgba(24,110,99,0.55)', width: 1 })
        }
        ghostOps.sort(function (a, b) { return b.depth - a.depth })
        for (var q = 0; q < ghostOps.length; q += 1) ops.push(ghostOps[q])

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

    function Model3DCard(props) {
      var [design, setDesign] = useState({ shape: 'box', w: 80, d: 60, h: 40 })
      var [camera, setCamera] = useState({ yaw: -0.85, pitch: 0.44, distance: 640 })
      var [dragging, setDragging] = useState(false)
      var [tick, setTick] = useState(0)
      var canvasRef = useRef(null)
      var dragRef = useRef(null)
      var progress = typeof props.progress === 'number' ? props.progress : null
      var active = props.active || null

      useEffect(function () {
        var canvas = canvasRef.current
        if (!canvas || typeof canvas.getContext !== 'function') return
        var wrap = canvas.parentElement
        var width = Math.max(240, wrap ? wrap.clientWidth : 640)
        var height = 380
        var ratio = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
        canvas.style.width = width + 'px'
        canvas.style.height = height + 'px'
        var context = canvas.getContext('2d')
        if (!context) return
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
        context.clearRect(0, 0, width, height)
        var ops = buildScene({
          view: { width: width, height: height },
          camera: camera,
          design: design,
          progress: progress
        })
        drawOps(context, ops)
      }, [camera.yaw, camera.pitch, camera.distance, design.shape, design.w, design.d, design.h, progress, tick])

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
            return Object.assign({}, current, { distance: Math.max(280, Math.min(1500, current.distance * delta)) })
          })
        }
        canvas.addEventListener('wheel', onWheel, { passive: false })
        return function () { canvas.removeEventListener('wheel', onWheel) }
      }, [])

      // Follow the project the child picked: a stored size becomes the shape here.
      useEffect(function () {
        var stored = props.active && props.active.size ? props.active.size : null
        if (stored) setDesign({ shape: stored.shape, w: stored.w, d: stored.d, h: stored.h })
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
        var parsed = Math.round(Number(value))
        if (!Number.isFinite(parsed)) return
        var clamped = Math.max(5, Math.min(400, parsed))
        setDesign(function (current) {
          var next = Object.assign({}, current)
          next[key] = clamped
          return next
        })
      }

      var volume = estimateVolume(design)
      var fits = design.w <= BED_SIZE && design.d <= BED_SIZE && design.h <= BED_SIZE
      var over = Math.max(design.w, design.d, design.h) - BED_SIZE

      var preset = function (yaw, pitch, distance) {
        setCamera({ yaw: yaw, pitch: pitch, distance: distance })
      }

      return h('div', { className: 'mh-card mh-3d' },
        h('div', { className: 'mh-canvasWrap', 'data-testid': 'magic-canvas-wrap' },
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
          })),
        h('p', { className: 'mh-hint' }, T('view3dHint')),
        h('div', { className: 'mh-3dRow' },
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
            h('button', { type: 'button', onClick: function () { preset(-0.85, 0.44, 640) } }, T('view3dIso')),
            h('button', { type: 'button', onClick: function () { preset(-1.5707963, 0.18, 620) } }, T('view3dFront')),
            h('button', { type: 'button', onClick: function () { preset(-1.5707963, 1.4499, 640) } }, T('view3dTop')))),
        h('div', { className: 'mh-3dRow' },
          ['w', 'd', 'h'].map(function (key, index) {
            var label = index === 0 ? T('view3dLength') : index === 1 ? T('view3dWidth') : T('view3dHeight')
            return h('label', { key: key, className: 'mh-field mh-fieldInline' },
              h('span', null, label),
              h('input', {
                className: 'mh-number',
                type: 'number',
                min: 5,
                max: 400,
                step: 5,
                value: design[key],
                'aria-label': label,
                onChange: function (event) { setSize(key, event.target.value) }
              }),
              h('span', { className: 'mh-unit' }, 'mm'))
          })),
        h('div', { className: 'mh-hud' },
          h('span', null, T('view3dVolume') + ' ', h('b', null, volume.toFixed(1) + ' cm³')),
          h('span', null, T('view3dSolid') + ' ', h('b', null, (volume * PLA_GRAMS_PER_CM3).toFixed(0) + ' g')),
          h('span', { className: fits ? 'mh-ok' : 'mh-warn' },
            fits ? T('view3dFits') : T('view3dOver') + ' +' + over + ' mm'),
          progress !== null
            ? h('span', null, T('view3dProgress') + ' ', h('b', null, progress + '%'))
            : null),
        h('p', { className: 'mh-hint' }, T('view3dEstimate')),
        h('div', { className: 'mh-cardActions' },
          h(Button, { variant: 'primary', onClick: function () { props.onAdd(design) } },
            active ? T('view3dApply') : T('view3dAdd')),
          h(Button, { onClick: function () { props.onAsk(design) } }, T('view3dAsk'))))
    }


    // ── printer card ───────────────────────────────────────────────────────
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
        if (form.host.trim() === '' || form.serial.trim() === '' || form.code.trim() === '') {
          setLocalProblem(T('printerInvalid'))
          return
        }
        setLocalProblem('')
        void printer.post({ host: form.host, serial: form.serial, accessCode: form.code }).then(function () {
          setEditing(false)
          setForm({ host: '', serial: '', code: '' })
        })
      }

      var statusRow = h('div', { className: 'mh-printerRows' },
        h('div', { className: 'mh-3dRow' },
          h('span', { className: 'mh-pill', 'data-state': linkState }, T('link.' + linkState)),
          config ? h('span', null, config.host + ' · ' + config.serial) : null,
          h('span', { className: 'mh-spacer' }),
          h(Button, { onClick: function () { void printer.post({ action: 'reconnect' }) } }, T('printerReconnect')),
          h(Button, { onClick: function () { void printer.post({ action: 'disconnect' }) } }, T('printerDisconnect')),
          h(Button, { onClick: function () { setEditing(true) } }, T('printerEdit'))),
        linkState !== 'connected' && linkDetail !== '' ? h('p', { className: 'mh-hint' }, linkDetail) : null,
        print === null
          ? h('p', { className: 'mh-hint' }, T('printerWaiting'))
          : h('div', { className: 'mh-printerLive' },
            h('div', { className: 'mh-3dRow' },
              h('b', null, T('state.' + (print.state || 'unknown'))),
              print.job ? h('span', { className: 'mh-hint' }, T('printerJob') + ': ' + print.job) : null,
              print.wifi ? h('span', { className: 'mh-hint' }, print.wifi) : null),
            typeof print.progress === 'number'
              ? h('div', { className: 'mh-3dRow' },
                h('div', { className: 'mh-meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': print.progress },
                  h('div', { className: 'mh-meterFill', style: { width: print.progress + '%' } })),
                h('span', { className: 'mh-hint' }, print.progress + '%'),
                typeof print.remainingMinutes === 'number'
                  ? h('span', { className: 'mh-hint' }, T('printerRemaining') + ' ' + print.remainingMinutes + ' ' + T('printerMinute'))
                  : null)
              : null,
            h('div', { className: 'mh-hud' },
              print.nozzle !== null ? h('span', null, T('printerNozzle') + ' ', h('b', null, print.nozzle + '℃')) : null,
              print.bed !== null ? h('span', null, T('printerBed') + ' ', h('b', null, print.bed + '℃')) : null,
              print.chamber !== null ? h('span', null, T('printerChamber') + ' ', h('b', null, print.chamber + '℃')) : null,
              typeof print.layer === 'number' && typeof print.layers === 'number'
                ? h('span', null, T('printerLayer') + ' ', h('b', null, print.layer + '/' + print.layers))
                : null,
              print.error > 0 ? h('span', { className: 'mh-warn' }, 'E' + print.error) : null),
            h('p', { className: 'mh-hint' }, T('printerReports') + ' ' + (view.reports || 0) + ' ' + T('printerReportsUnit'))))

      return h('div', { className: 'mh-card' },
        h('div', { className: 'mh-printerRows' },
          printer.problem
            ? h('p', { className: 'mh-banner', role: 'alert' }, printer.problem)
            : null,
          localProblem ? h('p', { className: 'mh-banner', role: 'alert' }, localProblem) : null,
          showForm
            ? h('div', { className: 'mh-form' },
              h('label', { className: 'mh-field' },
                h('span', null, T('printerHost')),
                h('input', {
                  className: 'mh-input',
                  type: 'text',
                  inputMode: 'decimal',
                  placeholder: T('printerHostPh'),
                  value: form.host,
                  onChange: function (event) { setForm(function (current) { return Object.assign({}, current, { host: event.target.value }) }) }
                })),
              h('label', { className: 'mh-field' },
                h('span', null, T('printerSerial')),
                h('input', {
                  className: 'mh-input',
                  type: 'text',
                  placeholder: T('printerSerialPh'),
                  value: form.serial,
                  onChange: function (event) { setForm(function (current) { return Object.assign({}, current, { serial: event.target.value }) }) }
                })),
              h('label', { className: 'mh-field' },
                h('span', null, T('printerCode')),
                h('input', {
                  className: 'mh-input',
                  type: 'password',
                  placeholder: T('printerCodePh'),
                  value: form.code,
                  onChange: function (event) { setForm(function (current) { return Object.assign({}, current, { code: event.target.value }) }) }
                })),
              h('div', { className: 'mh-cardActions' },
                h(Button, { variant: 'primary', disabled: printer.busy, onClick: submit }, T('printerSave')),
                config !== null ? h(Button, { onClick: function () { setEditing(false) } }, T('printerCancel')) : null),
              h('p', { className: 'mh-hint' }, T('printerSetup')))
            : statusRow))
    }

    // ── the panel ─────────────────────────────────────────────────────────
    function Panel() {
      var workshop = useWorkshop()
      var printer = usePrinter()
      var [spin, setSpin] = useState(null)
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
      var livePrint = printer.view ? printer.view.print : null

      var doSpin = function () {
        var spins = (workshop.ideas && workshop.ideas.spins) || null
        if (!spins || !Array.isArray(spins.subject) || spins.subject.length === 0) return
        var pick = function (list) { return list[Math.floor(Math.random() * list.length)] }
        setSpin({ subject: pick(spins.subject), verb: pick(spins.verb), twist: pick(spins.twist) })
      }

      useEffect(function () {
        if (spin === null && workshop.status === 'ready') doSpin()
      }, [workshop.status])

      var jump = function (step) {
        if (typeof document === 'undefined') return
        var target = document.getElementById('mh-step-' + step)
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }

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
              status: 'idea',
              createdAt: now,
              doneAt: null
            }])
          }
        })
        workshop.flash(T('ideaSaved'))
      }

      // Step 2 hands a size to step 3: it updates the project in progress, or
      // starts one when the child went straight to the 3D view.
      var applySize = function (design) {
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

      var steps = [
        { id: '1', label: T('flow1'), done: projects.length > 0 },
        { id: '2', label: T('flow2'), done: Boolean(active && active.size) },
        { id: '3', label: T('flow3'), done: Boolean(active) && checkedCount === CHECK_KEYS.length },
        { id: '4', label: T('flow4'), done: printerLink === 'connected' },
        { id: '5', label: T('flow5'), done: stars > 0 }
      ]
      var currentStep = '5'
      for (var stepIndex = 0; stepIndex < steps.length; stepIndex += 1) {
        if (!steps[stepIndex].done) { currentStep = steps[stepIndex].id; break }
      }

      return h('div', { className: 'mh-root' },
        h('style', null, STYLE),
        h('header', { className: 'mh-head' },
          h('div', { className: 'mh-titleRow' },
            h('h1', null, T('title')),
            h('span', { className: 'mh-starBadge' }, T('star') + ' ' + stars + ' ' + T('stars')),
            h('span', { className: 'mh-spacer' }),
            h(Button, { onClick: workshop.load }, T('refresh'))),
          h('p', { className: 'mh-sub' }, T('sub')),
          h('div', { className: 'mh-active' },
            h('span', { className: 'mh-activeLabel' }, T('nowDoing')),
            active ? h('b', null, active.title) : h('span', { className: 'mh-hint' }, T('nothingActive')),
            active ? h('span', { className: 'mh-pill', 'data-state': active.status }, T('stage.' + active.status)) : null)),
        h('div', { className: 'mh-scroll' },
          h('div', { className: 'mh-inner' },
            workshop.problem ? h('p', { className: 'mh-banner', role: 'alert' },
              workshop.problem + ' ',
              h('button', { type: 'button', className: 'mh-link', onClick: workshop.load }, T('retry'))) : null,
            workshop.notice ? h('p', { className: 'mh-banner mh-bannerOk', role: 'status' }, workshop.notice) : null,
            workshop.status === 'loading' && state === null
              ? h('p', { className: 'mh-hint' }, T('loading'))
              : null,
            h(StepRail, { steps: steps, current: currentStep, onJump: jump }),
            h(Section, { step: '1', id: 'mh-step-1', title: T('flow1'), hint: T('flow1.hint') },
              h(SpinCard, {
                spin: spin,
                onSpin: doSpin,
                onAsk: function () { if (spin) tellAi(spinPrompt(spin)) }
              }),
              h(Block, { title: T('ideasHeading'), hint: T('ideasHint') },
                cards.length === 0
                  ? h('p', { className: 'mh-hint' }, T('emptyIdea'))
                  : h('div', { className: 'mh-grid' }, cards.map(function (card) {
                    return h(IdeaCard, {
                      key: card.id,
                      card: card,
                      onAdd: function (item) {
                        var text = cardText(item)
                        addProject({ title: text.title, emoji: item.emoji, note: text.tag })
                      },
                      onAsk: function (item) { tellAi(cardPrompt(item)) }
                    })
                  })))),
            h(Section, { step: '2', id: 'mh-step-2', title: T('flow2'), hint: T('flow2.hint') },
              h(Model3DCard, {
                active: active,
                activeId: activeId,
                progress: livePrint && livePrint.state === 'running' && typeof livePrint.progress === 'number'
                  ? livePrint.progress
                  : null,
                onAdd: applySize,
                onAsk: function (design) { tellAi(designPrompt(design)) }
              })),
            h(Section, { step: '3', id: 'mh-step-3', title: T('flow3'), hint: T('flow3.hint') },
              h(Block, { title: T('boardHeading'), hint: T('boardHint') },
                state === null
                  ? h('p', { className: 'mh-hint' }, T('loading'))
                  : h(BoardCard, {
                    state: state,
                    onAdd: addProject,
                    onActivate: setActive,
                    onStage: setStage,
                    onRemove: removeProject
                  })),
              h(Block, { title: T('checkHeading'), hint: T('checkHint') },
                state === null
                  ? null
                  : h(ChecklistCard, { state: state, onToggle: toggleCheck, onReset: resetChecks })),
              h(Block, { title: T('safetyHeading') }, h(SafetyCard, null))),
            h(Section, { step: '4', id: 'mh-step-4', title: T('flow4'), hint: T('flow4.hint') },
              h(PrinterCard, { printer: printer })),
            h(Section, { step: '5', id: 'mh-step-5', title: T('flow5'), hint: T('flow5.hint') },
              h(DoneCard, { projects: projects, stars: stars, onJump: jump })),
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
      '.mh-root{--mh-base:var(--dsw-alias-bg-base,Canvas);--mh-surface:var(--dsw-alias-bg-layer-1,Canvas);--mh-surface2:var(--dsw-alias-bg-layer-2,Canvas);--mh-ink:var(--dsw-alias-label-primary,CanvasText);--mh-muted:var(--dsw-alias-label-secondary,GrayText);--mh-line:var(--dsw-alias-border-l1,light-dark(#e4e6ea,#3a3b40));--mh-line2:var(--dsw-alias-border-l2,light-dark(#d3d6db,#4a4b52));--mh-brand:var(--dsw-alias-brand-primary,Highlight);--mh-ok:var(--dsw-alias-state-success-primary,light-dark(#1a7f37,#4ac26b));--mh-warn:var(--dsw-alias-state-warn-primary,light-dark(#9a6700,#d4a72c));height:100%;min-height:0;display:flex;flex-direction:column;background:var(--mh-base);color:var(--mh-ink);font-family:inherit;font-size:14px;line-height:1.6;box-sizing:border-box;padding-top:min(var(--dsh-frame-top-clearance,0px),28px)}',
      '.mh-head{flex:none;padding:28px clamp(24px,4vw,48px) 0}',
      '.mh-titleRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '.mh-titleRow h1{margin:0;font-size:20px;line-height:28px;font-weight:500}',
      '.mh-sub{margin:4px 0 0;color:var(--mh-muted);font-size:13px}',
      '.mh-spacer{flex:1 1 auto}',
      '.mh-starBadge{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--mh-line);border-radius:999px;padding:2px 12px;font-size:13px}',
      '.mh-scroll{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable}',
      '.mh-inner{max-width:960px;margin:0 auto;padding:20px clamp(24px,4vw,48px) 56px;display:flex;flex-direction:column;gap:26px}',
      '@media(max-width:767px){.mh-head{padding-inline:20px}.mh-inner{padding-inline:20px}}',
      '.mh-section{display:flex;flex-direction:column;gap:10px}',
      '.mh-sectionHead{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;justify-content:space-between}',
      '.mh-h2{margin:0;font-size:15px;line-height:22px;font-weight:500}',
      '.mh-hint{margin:0;color:var(--mh-muted);font-size:12px}',
      '.mh-card{border:1px solid var(--mh-line);border-radius:12px;padding:14px 16px;background:var(--mh-surface)}',
      '.mh-spin{display:flex;flex-direction:column;gap:8px;background:var(--mh-surface2)}',
      '.mh-spinTop{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
      '.mh-spinActions{display:flex;gap:8px;flex-wrap:wrap}',
      '.mh-chips{display:flex;gap:8px;flex-wrap:wrap}',
      '.mh-chip{border:1px solid var(--mh-line);border-radius:999px;background:var(--mh-surface);padding:4px 12px;font-size:13px}',
      '.mh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}',
      '.mh-idea{display:flex;flex-direction:column;gap:4px}',
      '.mh-ideaTitle{display:flex;align-items:center;gap:8px;font-weight:500;overflow-wrap:anywhere}',
      '.mh-emoji{font-size:18px;line-height:1.2}',
      '.mh-tag{margin:2px 0 0;color:var(--mh-muted);font-size:13px}',
      '.mh-meta{display:flex;gap:12px;flex-wrap:wrap;color:var(--mh-muted);font-size:12px}',
      '.mh-level{color:var(--mh-brand);letter-spacing:1px}',
      '.mh-cardActions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
      '.mh-steps{margin:10px 0 0;padding-inline-start:20px;font-size:13px;display:flex;flex-direction:column;gap:4px}',
      '.mh-btn{appearance:none;border:1px solid var(--mh-line2);border-radius:8px;background:var(--mh-surface);color:var(--mh-ink);padding:5px 11px;font:inherit;font-size:13px;line-height:20px;cursor:pointer}',
      '.mh-btn:hover:enabled{background:var(--mh-surface2)}',
      '.mh-btn:disabled{opacity:.45;cursor:default}',
      '.mh-btn[data-variant=primary]{background:var(--mh-brand);border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff)}',
      '.mh-btn[data-variant=primary]:hover:enabled{filter:brightness(1.06)}',
      '.mh-btn:focus-visible,.mh-stage:focus-visible,.mh-iconBtn:focus-visible,.mh-input:focus-visible{outline:2px solid var(--mh-brand);outline-offset:2px}',
      '.mh-addRow{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}',
      '.mh-input{flex:1 1 220px;min-width:0;border:1px solid var(--mh-line2);border-radius:8px;background:var(--mh-base);color:var(--mh-ink);padding:5px 10px;font:inherit;font-size:13px;line-height:20px}',
      '.mh-empty{margin:0}',
      '.mh-rows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}',
      '.mh-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--mh-line);flex-wrap:wrap}',
      '.mh-row:first-child{border-top:0}',
      '.mh-rowMain{flex:1 1 160px;min-width:0;display:flex;flex-direction:column;gap:0}',
      '.mh-rowTitle{overflow-wrap:anywhere}',
      '.mh-rowNote{color:var(--mh-muted);font-size:12px;overflow-wrap:anywhere}',
      '.mh-stages{display:flex;gap:2px;flex-wrap:wrap}',
      '.mh-stage{appearance:none;border:1px solid transparent;background:transparent;color:var(--mh-muted);border-radius:6px;padding:2px 8px;font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.mh-stage[aria-pressed=true]{border-color:var(--mh-line2);background:var(--mh-surface2);color:var(--mh-ink)}',
      '.mh-iconBtn{appearance:none;border:1px solid transparent;background:transparent;color:var(--mh-muted);border-radius:6px;padding:2px 8px;font:inherit;font-size:13px;line-height:18px;cursor:pointer}',
      '.mh-iconBtn:hover{color:var(--mh-ink);background:var(--mh-surface2)}',
      '.mh-checkHead{display:flex;align-items:center;gap:12px;margin-bottom:8px}',
      '.mh-bar{flex:1 1 auto;height:6px;border-radius:999px;background:var(--mh-line);overflow:hidden}',
      '.mh-barFill{height:100%;background:var(--mh-ok);transition:width .2s ease}',
      '@media(prefers-reduced-motion:reduce){.mh-barFill{transition:none}}',
      '.mh-checks{display:flex;flex-direction:column;gap:4px}',
      '.mh-check{display:flex;align-items:flex-start;gap:10px;padding:4px 0;font-size:13px;cursor:pointer}',
      '.mh-check input{margin:4px 0 0;width:15px;height:15px;flex:none;accent-color:var(--mh-brand)}',
      '.mh-safety{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:13px}',
      '.mh-safety li{display:flex;gap:8px}',
      '.mh-safety li::before{content:"·";color:var(--mh-warn);font-weight:700}',
      '.mh-banner{margin:0;padding:8px 12px;border:1px solid var(--mh-line2);border-radius:8px;font-size:13px;color:var(--mh-muted)}',
      '.mh-bannerOk{color:var(--mh-ink);border-color:var(--mh-ok)}',
      '.mh-link{appearance:none;border:0;background:none;color:var(--mh-brand);font:inherit;font-size:13px;cursor:pointer;text-decoration:underline;padding:0}',
      '.mh-foot{margin:0;color:var(--mh-muted);font-size:12px}',
      '.mh-3d{display:flex;flex-direction:column;gap:10px}',
      '.mh-canvasWrap{border:1px solid var(--mh-line);border-radius:10px;overflow:hidden;background:var(--mh-surface2)}',
      '.mh-canvas{display:block;width:100%;height:380px;touch-action:none;cursor:grab}',
      '.mh-canvas[data-dragging=true]{cursor:grabbing}',
      '@media(max-width:767px){.mh-canvas{height:300px}}',
      '.mh-3dRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.mh-seg{display:inline-flex;border:1px solid var(--mh-line2);border-radius:8px;overflow:hidden}',
      '.mh-seg button{appearance:none;border:0;background:transparent;color:var(--mh-ink);padding:4px 10px;font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.mh-seg button[aria-pressed=true]{background:var(--mh-brand);color:var(--dsw-alias-label-primary-foreground,#fff)}',
      '.mh-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--mh-muted)}',
      '.mh-fieldInline{flex-direction:row;align-items:center;gap:6px}',
      '.mh-number{width:74px;border:1px solid var(--mh-line2);border-radius:8px;background:var(--mh-base);color:var(--mh-ink);padding:4px 8px;font:inherit;font-size:13px}',
      '.mh-unit{color:var(--mh-muted);font-size:12px}',
      '.mh-hud{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--mh-muted)}',
      '.mh-hud b{color:var(--mh-ink);font-weight:500}',
      '.mh-ok{color:var(--mh-ok)}',
      '.mh-warn{color:var(--mh-warn)}',
      '.mh-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--mh-line2);border-radius:999px;padding:1px 10px;font-size:12px}',
      '.mh-pill[data-state=connected]{border-color:var(--mh-ok);color:var(--mh-ok)}',
      '.mh-pill[data-state=retrying],.mh-pill[data-state=failed]{border-color:var(--mh-warn);color:var(--mh-warn)}',
      '.mh-printerRows{display:flex;flex-direction:column;gap:8px}',
      '.mh-printerLive{display:flex;flex-direction:column;gap:8px}',
      '.mh-meter{flex:1 1 160px;height:8px;border-radius:999px;background:var(--mh-line);overflow:hidden}',
      '.mh-meterFill{height:100%;background:var(--mh-brand);transition:width .4s ease}',
      '@media(prefers-reduced-motion:reduce){.mh-meterFill{transition:none}}',
      '.mh-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;align-items:end}',
      '.mh-form .mh-input{width:100%}',
      '.mh-section{scroll-margin-top:16px}',
      '.mh-rail{display:flex;gap:6px;flex-wrap:wrap;padding:6px;border:1px solid var(--mh-line);border-radius:12px;background:var(--mh-surface)}',
      '.mh-railStep{appearance:none;border:1px solid transparent;background:transparent;color:var(--mh-muted);border-radius:8px;padding:5px 10px;font:inherit;font-size:12px;line-height:18px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}',
      '.mh-railStep:hover{background:var(--mh-surface2)}',
      '.mh-railStep[data-state=done]{color:var(--mh-ok)}',
      '.mh-railStep[data-state=current]{border-color:var(--mh-brand);color:var(--mh-ink);background:var(--mh-surface2)}',
      '.mh-railNo{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:999px;border:1px solid currentColor;font-size:11px}',
      '.mh-stepNo{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;background:var(--mh-brand);color:var(--dsw-alias-label-primary-foreground,#fff);font-size:12px;font-weight:600}',
      '.mh-block{display:flex;flex-direction:column;gap:10px}',
      '.mh-blockHead{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;justify-content:space-between}',
      '.mh-h3{margin:0;font-size:14px;line-height:20px;font-weight:500}',
      '.mh-active{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;font-size:13px}',
      '.mh-activeLabel{color:var(--mh-muted);font-size:12px}',
      '.mh-badge{margin-inline-start:8px;padding:0 8px;border-radius:999px;border:1px solid var(--mh-brand);color:var(--mh-brand);font-size:11px;line-height:16px;white-space:nowrap}',
      '.mh-rowActive{background:var(--mh-surface2);border-radius:8px}',
      '.mh-pill[data-state=printing]{border-color:var(--mh-brand);color:var(--mh-brand)}',
      '.mh-pill[data-state=done]{border-color:var(--mh-ok);color:var(--mh-ok)}',
      '.mh-starRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px}',
      '.mh-starBig{font-size:16px;font-weight:500}',
      '.mh-doneList{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}',
      '.mh-doneRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--mh-line);padding-top:6px}',
      '.mh-doneRow:first-child{border-top:0;padding-top:0}',
      '.mh-doneTitle{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}'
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
