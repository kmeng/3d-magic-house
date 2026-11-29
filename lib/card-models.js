// Fixed dimensions preserve assembly fits when a card is regenerated or reopened.
export const cards = {
  keychain: [50, 22, 4.8, 1, '带 5 mm 挂孔和凸字的姓名牌，可改为最多六个拉丁字母。'],
  magnet: [86, 86, 6, 4, '四枚不同表情的冰箱贴，每枚背面有直径 8 mm、深 2 mm 的磁铁坑。'],
  pot: [70, 70, 65, 1, '内径 60 mm，盆底两个排水孔。'],
  'turtle-bank': [197, 113.47, 30.84, 3, '龟壳套在身体定位圈上粘合。底盖凸耳对准缺口插入，转约四分之一圈锁住。'],
  maze: [120, 120, 6, 1, '从一角沿折返通道滚到另一角，使用 3 mm 滚珠，沿顶边粘透明片。'],
  spinner: [82, 65, 12, 3, '24 齿驱动轮配 12 齿陀螺。小齿轮底面 6 mm 球座粘钢珠，把双孔架套在两根轴上定位，转动大轮后提起定位架。'],
  dragon: [169, 44.7, 28.25, 7, '七节连打小龙。销轴与轴套间隙 0.4 mm，平放切片，关闭支撑。'],
  stamp: [40, 40, 19.2, 1, '镜像的旗形 F 字印面，凸高 1.2 mm。握住底座，将印面蘸印泥。'],
  'pencil-castle': [90, 82, 75, 1, '中央笔仓与三个独立空心塔楼，底座有外沿。'],
  lamp: [64, 52, 62, 1, '开底小屋灯罩，墙厚 1.4 mm，窗洞透光。只配低压冷光灯串。'],
}

export function cardSolid(id, M, keep, label = 'MIA', holeDiameter = 5, cornerRadius = 0) {
  const move = (s,x,y,z) => keep(s.translate([x,y,z]))
  const box = (w,d,h,x=0,y=0,z=0) => move(keep(M.cube([w,d,h])),x-w/2,y-d/2,z)
  const cyl = (r,h,x=0,y=0,z=0,top=r) => move(keep(M.cylinder(h,r,top,64)),x,y,z)
  const join = (...s) => keep(M.union(s))
  const cut = (s,...tools) => keep(s.subtract(join(...tools)))
  const poly = (points,h,z=0) => move(keep(M.extrude([points],h)),0,0,z)
  const tube = (r,h,wall,x=0,y=0,floor=0) => cut(cyl(r,h,x,y),cyl(r-wall,h+2,x,y,floor || -1))
  if (id === 'keychain') {
    const glyphs = ['010101111101101','110101110101110','011100100100011','110101101101110','111100110100111','111100110100100','011100101101011','101101111101101','111010010010111','001001001101010','101101110101101','100100100100111','101111111101101','101111111111101','010101101101010','110101110100100','010101101111011','110101110101101','011100010001110','111010010010010','101101101101111','101101101101010','101101111111101','101101010101101','101101010010010','111001010100111']
    if (!Number.isFinite(holeDiameter) || holeDiameter < 4 || holeDiameter > 8 ||
        !Number.isFinite(cornerRadius) || cornerRadius < 0 || cornerRadius > 8) throw new RangeError('Invalid keychain dimensions')
    const outline = []
    if (cornerRadius > 0) {
      for (let corner = 0; corner < 4; corner++) {
        const cx = (corner === 0 || corner === 3 ? 1 : -1) * (25 - cornerRadius)
        const cy = (corner < 2 ? 1 : -1) * (11 - cornerRadius)
        for (let step = 0; step <= 16; step++) {
          const angle = (corner + step / 16) * Math.PI / 2
          outline.push([cx + cornerRadius * Math.cos(angle), cy + cornerRadius * Math.sin(angle)])
        }
      }
    }
    const blank = cornerRadius > 0 ? poly(outline,4) : box(50,22,4)
    const plate = cut(blank,cyl(holeDiameter / 2,6,-19,0,-1))
    const pixels = [plate]
    const letters = /^[A-Z]{1,6}$/.test(label) ? label : 'MIA'
    const pitch = Math.min(2, 33/(letters.length*4))
    for (let i=0;i<letters.length;i++) {
      const glyph = glyphs[letters.charCodeAt(i)-65]
      for (let j=0;j<15;j++) if (glyph[j]==='1') {
        pixels.push(box(pitch+0.08,pitch+0.08,0.9,4+(4*i+j%3-(letters.length*4-2)/2)*pitch,(2-Math.floor(j/3))*pitch,3.9))
      }
    }
    return join(...pixels)
  }
  if (id === 'pot') return cut(join(tube(32,65,2,0,0,3),move(tube(35,3,5),0,0,62)),cyl(2.5,6,-10,0,-1),cyl(2.5,6,10,0,-1))
  if (id === 'magnet') {
    const face = cut(cyl(20,5),cyl(4,3,0,0,-1))
    const smile = cut(cyl(10,1,0,0,5),cyl(9,3,0,2,4),box(22,14,3,0,5,4))
    return join(...[0,1,2,3].map(i => {
      const left = i === 1 ? box(5,1.6,1,-7,5,5) : cyl(2,1,-7,5,5)
      const mouth = i < 2 ? smile : i === 2 ? move(tube(4,1,1.6),0,-6,5) : box(12,2,1,0,-6,5)
      return move(join(face,left,cyl(2,1,7,5,5),mouth),i%2 ? 23 : -23,i<2 ? 23 : -23,0)
    }))
  }
  if (id === 'stamp') {
    const letter = join(box(2.6,17,1.2,5,0,18),box(13,2.6,1.2,0,7.2,18),box(10,2.6,1.2,1.5,0,18))
    return join(cyl(20,18),letter)
  }
  if (id === 'maze') {
    const walls = [cut(box(120,120,6),box(116,116,7,0,0,2))]
    for (let i=0;i<7;i++) walls.push(box(2,102,4,-45+i*15,i%2 ? 7 : -7,2))
    return join(...walls)
  }
  if (id === 'pencil-castle') {
    const towers = [[-30,-22],[30,-22],[0,30]]
    const castle = join(box(62,58,65),box(64,60,3),...towers.flatMap(([x,y]) => [cyl(14,75,x,y),cyl(15,3,x,y)]))
    return cut(castle,box(38,35,68,0,-2,4),...towers.map(([x,y])=>cyl(11,76,x,y,4)))
  }
  if (id === 'lamp') {
    // Open underside and a pitched roof. Extrude the gable along the depth.
    const gable = (w,d,wall,peak) => move(keep(poly([[-w/2,0],[w/2,0],[w/2,wall],[0,peak],[-w/2,wall]],d).rotate([90,0,0])),0,d/2,0)
    return cut(gable(64,52,34,62),move(gable(61.2,49.2,34.2,61.15),0,0,-1),
      box(10,55,12,-15,0,12),box(10,55,12,15,0,12))
  }
  const ellipsoid = (rx,ry,rz,x,y,z) => move(keep(keep(M.sphere(1,32)).scale([rx,ry,rz])),x,y,z)
  const grounded = solid => keep(solid.intersect(box(250,200,100,0,0,0)))
  if (id === 'turtle-bank') {
    const dome = grounded(ellipsoid(41,35,30,0,0,1))
    const inner = ellipsoid(38.4,32.4,27.3,0,0,1)
    // Shallow hexagonal scute seams stop in the outer skin of the shell.
    const seams = []
    for (let row=-2;row<=2;row++) for (let col=-2;col<=2;col++) {
      const cx = col*18, cy = (row+(Math.abs(col)%2)/2)*Math.sqrt(3)*12
      const hex = r => Array.from({length:6},(_,i)=>[cx+r*Math.cos(i*Math.PI/3),cy+r*Math.sin(i*Math.PI/3)])
      seams.push(cut(poly(hex(12.4),39),poly(hex(11.6),41,-1)))
    }
    const grooves = cut(join(...seams),ellipsoid(40,34,29,0,0,1))
    const seat = cut(cyl(33,5),cyl(31.6,7,0,0,-1))
    const shell = cut(join(cut(dome,inner),seat),grooves,box(32,4,36,0,0,8))
    const limbs = []
    for (const fore of [-1,1]) for (const side of [-1,1]) {
      const foot = keep(ellipsoid(14,7,6,0,0,2).rotate([0,0,fore*side*40]))
      limbs.push(move(foot,fore*26,side*25,0))
    }
    const head = ellipsoid(13,10,9,47,0,8)
    const eyes = [-1,1].map(side=>cut(ellipsoid(3.3,2.3,3.2,52,side*7.7,12),
      ellipsoid(1.4,1.5,1.6,53,side*9.5,12.5)))
    const appendages = grounded(join(ellipsoid(12,7,6,36,0,5),head,...eyes,...limbs,
      poly([[-31,5],[-48,0],[-31,-5]],4)))
    const shellClearance = move(grounded(ellipsoid(41.4,35.4,30.4,0,0,1)),0,0,4.8)
    const body = join(cyl(34,5),tube(31.3,9,2.4),cut(appendages,shellClearance))
    const neck = cut(body,cyl(16,12,0,0,-1),box(39,6.4,12,0,0,-1))
    const lid = join(cyl(21,2),cyl(15.6,5.5,0,0,2),box(38,5.6,2,0,0,7.5))
    return join(move(shell,-58,10,0),move(neck,38,10,0),move(lid,0,-47,0))
  }
  if (id === 'spinner') {
    const gear = teeth => {
      const points = []
      for (let i=0;i<teeth;i++) for (const [phase,delta] of [[-.5,-1.3],[-.31,-1.3],[-.13,1],[.13,1],[.31,-1.3]]) {
        const angle = 2*Math.PI*(i+phase)/teeth
        points.push([(teeth+delta)*Math.cos(angle),(teeth+delta)*Math.sin(angle)])
      }
      return poly(points,5)
    }
    const driver = join(gear(24),cyl(2.7,7,0,0,5))
    const rotor = cut(join(gear(12),cyl(2.7,7,0,0,5)),cyl(3,3,0,0,-1))
    const guide = cut(box(49,11,3),cyl(3,5,-18.1,0,-1),cyl(3,5,18.1,0,-1))
    return join(move(driver,-20,0,0),move(rotor,24,0,0),move(guide,0,-34,0))
  }
  if (id === 'dragon') {
    const links = []
    for (let i=0;i<7;i++) {
      const x = (i-3)*18
      const width = [10,10,11,10,8.5,7,5][i]
      // The armour arches over the captive pin; the circular relief preserves its sweep.
      const armour = grounded(ellipsoid(8.3,width,8,x-1,0,7))
      const pieces = [box(6,10,8,x),cut(armour,cyl(6.5,11,x+9),cyl(5.1,11,x-9))]
      const crest = keep(poly([[-3,0],[4,0],[6,8],[1,6]],2.4).rotate([90,0,0]))
      pieces.push(move(crest,x,1.2,13))
      // Each link carries the pin on its right and the sleeve on its left.
      if (i<6) pieces.push(box(10,5,2,x+5),cyl(4.6,2,x+9),cyl(3,6,x+9,0,2),cyl(3,2,x+9,0,8,4.6))
      if (i>0) {
        const socket = cut(join(cyl(5.7,5.2,x-9,0,2.4),box(8,6,5.2,x-5,0,2.4)),cyl(3.4,8,x-9,0,1))
        pieces.push(socket)
      }
      if (i===1 || i===5) {
        for (const side of [-1,1]) pieces.push(box(5,7,3,x,side*7),cyl(3,3,x-1,side*10))
      }
      if (i===0) {
        pieces.push(grounded(ellipsoid(12,12,10,x-10,0,9)),grounded(ellipsoid(12,8,5.5,x-20,0,5)))
        for (const side of [-1,1]) {
          const horn = keep(keep(M.cylinder(15,3.4,0.7,16)).rotate([-side*17,26,0]))
          pieces.push(move(horn,x-9,side*6,15))
          pieces.push(cut(ellipsoid(3.8,2.8,3.4,x-14,side*9.3,12),
            ellipsoid(1.3,1.8,2,x-15,side*11.7,12)))
          pieces.push(cyl(1.4,2,x-26,side*3,8))
        }
      }
      if (i===2) {
        // Swept, scalloped wings rise from the shoulder with thick printable membranes.
        for (const side of [-1,1]) {
          const membrane = poly([[0,0],[-2,8],[-5,18],[2,15],[5,22],[8,13],[10,15],[7,7],[4,0]].reverse(),2.6)
          const wing = keep(membrane.rotate([42,0,0]))
          pieces.push(move(side > 0 ? wing : keep(wing.mirror([0,1,0])),x,side*6,10))
        }
      }
      if (i===6) pieces.push(poly([[x,-5],[x+13,-3],[x+23,2],[x+29,7],[x+18,5],[x+10,3],[x,5]],5))
      links.push(join(...pieces))
    }
    return join(...links)
  }
  throw new Error('Unknown card model')
}
