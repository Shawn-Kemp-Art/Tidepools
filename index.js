
document.body.innerHTML = '<style>div{color: grey;text-align:center;position:absolute;margin:auto;top:0;right:0;bottom:0;left:0;width:500px;height:100px;}</style><body><div id="loading"><p>This could take a while, please give it at least 5 minutes to render.</p><br><h1 class="spin">⏳</h1><br><h3>Press <strong>?</strong> for shortcut keys</h3><br><p><small>Output contains an embedded blueprint for creating an IRL wall sculpture</small></p></div></body>';

paper.install(window);
window.onload = function() {

document.body.innerHTML = '<style>body {margin: 0px;text-align: center;}</style><canvas resize="true" style="display:block;width:100%;" id="myCanvas"></canvas>';

setquery("fxhash",$fx.hash);
var initialTime = new Date().getTime();

//file name 
var fileName = $fx.hash;

var canvas = document.getElementById("myCanvas");

paper.setup('myCanvas');
paper.activate();

//vvvvvvvvvvvvvvv CLIPPER BOOLEAN ENGINE vvvvvvvvvvvvvvv
var CLIP_SCALE = 100;   // Integer precision for Clipper (100 = 0.01 unit resolution)
var CLIP_FLATTEN = 0.1; // Bezier-to-polygon tolerance (lower = smoother, more points)

function _toClipperPaths(paperItem) {
    var clone = paperItem.clone({ insert: false });
    clone.flatten(CLIP_FLATTEN);
    var children = (clone.className === 'CompoundPath') ? clone.children : [clone];
    var result = [];
    for (var i = 0; i < children.length; i++) {
        var segs = children[i].segments;
        if (segs.length < 3) continue;
        var pts = new Array(segs.length);
        for (var j = 0; j < segs.length; j++) {
            pts[j] = { X: Math.round(segs[j].point.x * CLIP_SCALE),
                       Y: Math.round(segs[j].point.y * CLIP_SCALE) };
        }
        result.push(pts);
    }
    clone.remove();
    return result;
}

function _fromClipperPaths(clipperPaths) {
    if (!clipperPaths || clipperPaths.length === 0) return new Path();
    var compound = new CompoundPath({});
    for (var i = 0; i < clipperPaths.length; i++) {
        var pts = clipperPaths[i];
        if (pts.length < 3) continue;
        var paperPts = new Array(pts.length);
        for (var j = 0; j < pts.length; j++) {
            paperPts[j] = new Point(pts[j].X / CLIP_SCALE, pts[j].Y / CLIP_SCALE);
        }
        compound.addChild(new Path({ segments: paperPts, closed: true, insert: false }));
    }
    // Use non-zero winding — matches Paper.js canvas default and Clipper's output orientation.
    // CleanPolygons removes near-degenerate edges that can cause winding flips at fine tolerances.
    ClipperLib.Clipper.CleanPolygons(clipperPaths, 0.5);
    compound.reorient(true, true);
    return compound;
}

function _clipBool(a, b, clipType) {
    var savedStyle = a.style;
    var clipper = new ClipperLib.Clipper();
    clipper.AddPaths(_toClipperPaths(a), ClipperLib.PolyType.ptSubject, true);
    clipper.AddPaths(_toClipperPaths(b), ClipperLib.PolyType.ptClip, true);
    var solution = new ClipperLib.Paths();
    clipper.Execute(clipType, solution,
        ClipperLib.PolyFillType.pftNonZero,
        ClipperLib.PolyFillType.pftNonZero);
    var result = _fromClipperPaths(solution);
    result.style = savedStyle;
    return result;
}

function clipUnite(a, b)     { return _clipBool(a, b, ClipperLib.ClipType.ctUnion); }
function clipSubtract(a, b)  { return _clipBool(a, b, ClipperLib.ClipType.ctDifference); }
function clipIntersect(a, b) { return _clipBool(a, b, ClipperLib.ClipType.ctIntersection); }
//^^^^^^^^^^^^^ END CLIPPER BOOLEAN ENGINE ^^^^^^^^^^^^^

console.log('hash: '+$fx.hash)
console.log('#'+$fx.iteration)

canvas.style.background = "white";

//Set a seed value for Perlin
var seed = Math.floor($fx.rand()*10000000000000000);

//initialize perlin noise 
var noise = new perlinNoise3d();
noise.noiseSeed(seed);

//read in query strings
var qcolor1 = "AllColors";
if(new URLSearchParams(window.location.search).get('c1')){qcolor1 = new URLSearchParams(window.location.search).get('c1')}; //colors1
var qcolor2 = "None";
if(new URLSearchParams(window.location.search).get('c2')){qcolor2 = new URLSearchParams(window.location.search).get('c2')}; //colors2
var qcolor3 = "None";
if(new URLSearchParams(window.location.search).get('c3')){qcolor3 = new URLSearchParams(window.location.search).get('c3')}; //colors3
var qcolors = R.random_int(1,6);
if(new URLSearchParams(window.location.search).get('c')){qcolors = new URLSearchParams(window.location.search).get('c')}; //number of colors
var qsize = "2";
if(new URLSearchParams(window.location.search).get('s')){qsize = new URLSearchParams(window.location.search).get('s')}; //size
var qlayers = 12;
if(new URLSearchParams(window.location.search).get('l')){qlayers = parseInt(new URLSearchParams(window.location.search).get('l'))}; //number of layers
var qwells = R.random_int(4,14);
if(new URLSearchParams(window.location.search).get('d')){qwells = parseInt(new URLSearchParams(window.location.search).get('d'))}; //number of wells (complexity)

var qaspect = "4:5";
if(new URLSearchParams(window.location.search).get('aspect')){qaspect = new URLSearchParams(window.location.search).get('aspect')}; //aspect ratio

var qpools = R.random_choice(["overlapping", "separate", "mixed"]);
if(new URLSearchParams(window.location.search).get('po') && new URLSearchParams(window.location.search).get('po') != "random"){qpools = new URLSearchParams(window.location.search).get('po')}; //pool layout: overlapping, separate, mixed, or random (picked from the hash)
var qplacement = "random";
if(new URLSearchParams(window.location.search).get('pm')){qplacement = new URLSearchParams(window.location.search).get('pm')}; //well placement: random, phyllotaxis, poisson, voronoi
var qwellsize = R.random_int(12,22);
if(new URLSearchParams(window.location.search).get('ws')){qwellsize = parseInt(new URLSearchParams(window.location.search).get('ws'))}; //average well radius, % of the drawing area; in separate/mixed, the size of the pool cluster
var qaspectvar = R.random_int(0,10);
if(new URLSearchParams(window.location.search).get('av')){qaspectvar = parseInt(new URLSearchParams(window.location.search).get('av'))}; //0 = round wells, 10 = strongly elongated
var qskew = R.random_int(3,8);
if(new URLSearchParams(window.location.search).get('sk')){qskew = parseInt(new URLSearchParams(window.location.search).get('sk'))}; //0 = symmetric wells, 10 = lopsided with one steep side
var qblob = R.random_int(4,9);
if(new URLSearchParams(window.location.search).get('bl')){qblob = parseInt(new URLSearchParams(window.location.search).get('bl'))}; //0 = elliptical wells, 10 = strongly lobed pebble outlines
var qwarpfreq = R.random_int(2,6);
if(new URLSearchParams(window.location.search).get('wf')){qwarpfreq = parseInt(new URLSearchParams(window.location.search).get('wf'))}; //domain warp frequency
var qwarpamp = R.random_int(3,10);
if(new URLSearchParams(window.location.search).get('wa')){qwarpamp = parseInt(new URLSearchParams(window.location.search).get('wa'))}; //domain warp amplitude, % of the drawing area
var qsmink = R.random_int(6,20);
if(new URLSearchParams(window.location.search).get('k')){qsmink = parseInt(new URLSearchParams(window.location.search).get('k'))}; //smooth-min k x100: softness of shared walls
var qfloor = 1;
if(new URLSearchParams(window.location.search).get('fl')){qfloor = parseInt(new URLSearchParams(window.location.search).get('fl'))}; //hole floor opening onto the back panel: 1 = smallest, 10 = widest
var qthickness = 1.5875; // 1/16 in
if(new URLSearchParams(window.location.search).get('th')){qthickness = parseFloat(new URLSearchParams(window.location.search).get('th'))}; //paper thickness, mm
var qminwall = 1.8;
if(new URLSearchParams(window.location.search).get('mw')){qminwall = parseFloat(new URLSearchParams(window.location.search).get('mw'))}; //minimum wall width, mm
var qminhole = 10;
if(new URLSearchParams(window.location.search).get('mh')){qminhole = parseFloat(new URLSearchParams(window.location.search).get('mh'))}; //minimum hole / island area, mm^2



var qorientation =R.random_int(1,2) < 2 ? "portrait" : "landscape";
var qframecolor = R.random_int(0,3) < 1 ? "White" : R.random_int(1,3) < 2 ? "Mocha" : "Random";     
var qmatwidth = R.random_int(50,100);
var qshading = "depth";
if(new URLSearchParams(window.location.search).get('sh')){qshading = new URLSearchParams(window.location.search).get('sh')}; //layer colors: depth (dark at the bottom of the pools) or alternate

// The story features draw from their own seeded stream, so adding them leaves every
// earlier random draw (palette, wells, layout) where it was.
var _q = new URLSearchParams(window.location.search);
function _mulberry(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; }; }
var R2 = _mulberry((seed % 2147483647) + 977);
function r2pick(opts, weights){ var tot = 0, i; for (i = 0; i < weights.length; i++) tot += weights[i]; var x = R2()*tot; for (i = 0; i < opts.length; i++){ x -= weights[i]; if (x < 0) return opts[i]; } return opts[opts.length-1]; }
var qlife = r2pick(["none","one","few"], [2,4,4]);
if(_q.get('li') && _q.get('li') != 'random'){qlife = _q.get('li')}; //creatures on the pool floors: none, one, few
var qripples = r2pick(["none","ripples"], [5,5]);
if(_q.get('rp') && _q.get('rp') != 'random'){qripples = _q.get('rp')}; //rippled light cut into the pool floors: none, ripples
var qtexture = r2pick(["none","light","heavy"], [3,4,3]);
if(_q.get('tx') && _q.get('tx') != 'random'){qtexture = _q.get('tx')}; //barnacle pits on the rock between pools: none, light, heavy
var qheart = r2pick(["no","yes"], [4,6]);
if(_q.get('hp') && _q.get('hp') != 'random'){qheart = _q.get('hp')}; //heart pool: one larger pool reaches deeper, into an accent color
var qpeople = 0;
if(_q.get('pp')){qpeople = parseInt(_q.get('pp'))}; //pools as people: 0 = off, 1-12 = that many separate pools
// pe=yes: the Pools count (d) is the number of people, one separate pool each.
if(_q.get('pe') == 'yes' && !(qpeople > 0)){qpeople = qwells};
var qchannels = r2pick(["none","together","pairs"], [6,2,2]);
if(_q.get('ch') && _q.get('ch') != 'random'){qchannels = _q.get('ch')}; //channels between pools: none, together (all joined), pairs
var qtideline = r2pick(["none","line"], [5,5]);
if(_q.get('td') && _q.get('td') != 'random'){qtideline = _q.get('td')}; //high-water line across the rock: none, line
var qocean = r2pick(["none","top","right","bottom","left"], [2,2,2,2,2]);
if(_q.get('oc') && _q.get('oc') != 'random'){qocean = _q.get('oc')}; //the side the waves come from: none, top, right, bottom, left


//fxparams
definitions = [
    {
        id: "layers",
        name: "Layers",
        type: "number",
        default: qlayers,
        options: {
            min: 6,
            max: 24,
            step: 1,
        },  
    },
    {
        id: "orientation",
        name: "Orientation",
        type: "select",
        default: qorientation,
        options: {options: ["portrait", "landscape"]},
    },
    {
        id: "aspectratio",
        name: "Aspect ratio",
        type: "select",
        default: qaspect,
        options: {options: ["1:1", "2:5","3:5","4:5","54:86","296:420"]},
    },
    {
        id: "size",
        name: "Size",
        type: "select",
        default: qsize,
        options: {options: ["1", "2", "3"]},
    },
    {
        id: "colors",
        name: "Max # of colors",
        type: "number",
        default: qcolors,
        options: {
            min: 1,
            max: 6,
            step: 1,
        },  
    },
    {
        id: "colors1",
        name: "Pallete 1",
        type: "select",
        default: qcolor1,
        options: {options: palleteNames},
    },
    {
        id: "colors2",
        name: "Pallete 2",
        type: "select",
        default: qcolor2,
        options: {options: palleteNames},
    },
    {
        id: "colors3",
        name: "Pallete 3",
        type: "select",
        default: qcolor3,
        options: {options: palleteNames},
    },
    {
        id: "framecolor",
        name: "Frame color",
        type: "select",
        default: qframecolor,
        options: {options: ["Random","White","Mocha"]},
    },
    {
        id: "wells",
        name: "Wells",
        type: "number",
        default: qwells,
        options: {min: 1, max: 14, step: 1},
    },
    {
        id: "shading",
        name: "Shading",
        type: "select",
        default: qshading,
        options: {options: ["depth", "alternate"]},
    },
    {
        id: "life",
        name: "Life in the pools",
        type: "select",
        default: qlife,
        options: {options: ["none", "one", "few"]},
    },
    {
        id: "ripples",
        name: "Light on the floor",
        type: "select",
        default: qripples,
        options: {options: ["none", "ripples"]},
    },
    {
        id: "texture",
        name: "Rock texture",
        type: "select",
        default: qtexture,
        options: {options: ["none", "light", "heavy"]},
    },
    {
        id: "heart",
        name: "Heart pool",
        type: "select",
        default: qheart,
        options: {options: ["no", "yes"]},
    },
    {
        id: "people",
        name: "Pools as people",
        type: "number",
        default: qpeople,
        options: {min: 0, max: 14, step: 1},
    },
    {
        id: "channels",
        name: "Channels",
        type: "select",
        default: qchannels,
        options: {options: ["none", "together", "pairs"]},
    },
    {
        id: "tideline",
        name: "Tide line",
        type: "select",
        default: qtideline,
        options: {options: ["none", "line"]},
    },
    {
        id: "ocean",
        name: "Ocean side",
        type: "select",
        default: qocean,
        options: {options: ["none", "top", "right", "bottom", "left"]},
    },
    {
        id: "pools",
        name: "Pool layout",
        type: "select",
        default: qpools,
        options: {options: ["overlapping", "separate", "mixed"]},
    },
    {
        id: "placement",
        name: "Well placement",
        type: "select",
        default: qplacement,
        options: {options: ["random", "phyllotaxis", "poisson", "voronoi"]},
    },
    {
        id: "wellsize",
        name: "Well size",
        type: "number",
        default: qwellsize,
        options: {min: 8, max: 30, step: 1},
    },
    {
        id: "aspectvar",
        name: "Well elongation",
        type: "number",
        default: qaspectvar,
        options: {min: 0, max: 10, step: 1},
    },
    {
        id: "skew",
        name: "Skew strength",
        type: "number",
        default: qskew,
        options: {min: 0, max: 10, step: 1},
    },
    {
        id: "blob",
        name: "Blobbiness",
        type: "number",
        default: qblob,
        options: {min: 0, max: 10, step: 1},
    },
    {
        id: "floor",
        name: "Hole floor size",
        type: "number",
        default: qfloor,
        options: {min: 1, max: 10, step: 1},
    },
    {
        id: "warpfreq",
        name: "Warp frequency",
        type: "number",
        default: qwarpfreq,
        options: {min: 1, max: 10, step: 1},
    },
    {
        id: "warpamp",
        name: "Warp amplitude",
        type: "number",
        default: qwarpamp,
        options: {min: 0, max: 15, step: 1},
    },
    {
        id: "smink",
        name: "Shared wall softness",
        type: "number",
        default: qsmink,
        options: {min: 2, max: 50, step: 1},
    },
    {
        id: "thickness",
        name: "Paper thickness (mm)",
        type: "number",
        default: qthickness,
        options: {min: 0.3, max: 3.2, step: 0.0025},
    },
    {
        id: "minwall",
        name: "Min wall width (mm)",
        type: "number",
        default: qminwall,
        options: {min: 0.5, max: 6, step: 0.1},
    },
    {
        id: "minhole",
        name: "Min hole area (mm²)",
        type: "number",
        default: qminhole,
        options: {min: 1, max: 100, step: 1},
    },
    {
        id: "matwidth",
        name: "Mat size",
        type: "number",
        default: qmatwidth,
        options: {
            min: 50,
            max: 150,
            step: 10,
        },  
    },
   
    ]


$fx.params(definitions)
var scale = $fx.getParam('size');
var stacks = $fx.getParam('layers');
var numofcolors = $fx.getParam('colors');


//Set the properties for the artwork where 100 = 1 inch
var wide = 800; 
var high = 1000; 

if ($fx.getParam('aspectratio')== "1:1"){wide = 800; high = 800};
if ($fx.getParam('aspectratio')== "2:5"){wide = 400; high = 1000};
if ($fx.getParam('aspectratio')== "3:5"){wide = 600; high = 1000};
if ($fx.getParam('aspectratio')== "4:5"){wide = 800; high = 1000};
if ($fx.getParam('aspectratio')== "54:86"){wide = 540; high = 860};
if ($fx.getParam('aspectratio')== "296:420"){wide =705; high = 1000};


var ratio = 1/scale;//use 1/4 for 32x40 - 1/3 for 24x30 - 1/2 for 16x20 - 1/1 for 8x10
var minOffset = ~~(7*ratio); //this is aproximatly .125"
var framewidth = ~~($fx.getParam('matwidth')*ratio*scale); 
var framradius = 0;


// Set a canvas size for when layers are exploded where 100=1in
var panelWide = 1600; 
var panelHigh = 2000; 
 
paper.view.viewSize.width = 2400;
paper.view.viewSize.height = 2400;


var colors = []; var palette = []; 

// set a pallete based on color schemes
var newPalette = [];
newPalette = this[$fx.getParam('colors1')].concat(this[$fx.getParam('colors2')],this[$fx.getParam('colors3')]);
// pal: the exact paper colors to draw from, as "Name:HEX" pairs separated by commas
// (the studio sends the colors in stock for the chosen tones). It replaces the named
// palettes above; without it the generator works as before.
var qpal = parseColorList(new URLSearchParams(window.location.search).get('pal'));
if (qpal.length) newPalette = qpal;
function parseColorList(s){
    if (!s) return [];
    return s.split(',').map(function(entry){
        var i = entry.lastIndexOf(':');
        var name = (i >= 0 ? entry.slice(0, i) : '').trim();
        var hex = (i >= 0 ? entry.slice(i+1) : entry).trim().replace(/^#/, '').toUpperCase();
        if (!/^[0-9A-F]{6}$/.test(hex)) return null;
        return {"Hex": "#"+hex, "Name": name || "#"+hex};
    }).filter(function(c){ return c; });
}
for (c=0; c<numofcolors; c=c+1){palette[c] = newPalette[R.random_int(0, newPalette.length-1)]}  
console.log(newPalette);

//alternate colors
p=0;for (var c=0; c<stacks; c=c+1){colors[c] = palette[p];p=p+1;if(p==palette.length){p=0};}

// Depth shading: the palette's colors run dark to light from the back panel up, in even
// bands of layers, so the bottom of every pool is its darkest water.
// Heart pool: the bottom accentLayers layers are cut only inside the heart pool, so their
// color shows nowhere else. The rest of the stack shades as usual above them.
var heartOn = $fx.getParam('heart') == "yes";
var accentLayers = heartOn ? Math.max(1, Math.round((stacks - 1)*0.12)) : 0;
var _rgb = function(c){ var h = c.Hex.replace('#',''); return [parseInt(h.substr(0,2),16), parseInt(h.substr(2,2),16), parseInt(h.substr(4,2),16)]; };
var lum = function(c){ var v = _rgb(c); return 0.2126*v[0] + 0.7152*v[1] + 0.0722*v[2]; };
var shades = [];
for (var c=0; c<palette.length; c++) if (!shades.some(function(o){ return o.Hex == palette[c].Hex; })) shades.push(palette[c]);
shades.sort(function(a, b){ return lum(a) - lum(b); });
if ($fx.getParam('shading') == "depth") {
    var band = stacks - accentLayers;
    for (var c=0; c<band; c++) colors[accentLayers + c] = shades[Math.min(shades.length-1, Math.floor(c*shades.length/band))];
}
var accentColor = null;
if (accentLayers > 0) {
    // The accent is the palette color that stands furthest from every shade in use.
    var pickFrom = function(list){
        var best = null, bestD = -1;
        for (var i = 0; i < list.length; i++) {
            if (shades.some(function(o){ return o.Hex == list[i].Hex; })) continue;
            var a = _rgb(list[i]), d = Infinity, l = lum(list[i]);
            for (var k = 0; k < shades.length; k++) { var b = _rgb(shades[k]); d = Math.min(d, Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2])); }
            // A color, not black or white: saturation counts, near-neutrals lose.
            var sat = Math.max(a[0], a[1], a[2]) - Math.min(a[0], a[1], a[2]);
            d = d*(0.35 + sat/255) - (l < 40 || l > 240 ? 200 : 0);
            if (d > bestD) { bestD = d; best = list[i]; }
        }
        return best;
    };
    accentColor = pickFrom(newPalette) || pickFrom(AllColors);
    for (var c=0; c<accentLayers; c++) colors[c] = accentColor;
}

console.log(colors);

if ($fx.getParam('framecolor')=="White"){colors[stacks-1]={"Hex":"#FFFFFF", "Name":"Smooth White"}};
if ($fx.getParam('framecolor')=="Mocha"){colors[stacks-1]={"Hex":"#4C4638", "Name":"Mocha"}};
// fc: the color of the top (frame) layer, as "Name:HEX". Overrides the frame color above.
var qfc = parseColorList(new URLSearchParams(window.location.search).get('fc'));
if (qfc.length) colors[stacks-1] = qfc[0];


var woodframe = new Path();var framegap = new Path();
var fColor = frameColors[R.random_int(0, frameColors.length-1)];
fColor = {"Hex":"#60513D","Name":"Walnut"};
var frameColor = fColor.Hex;

//adjust the canvas dimensions
w=wide;h=high;
var orientation="Portrait";
 
if ($fx.getParam('orientation')=="landscape"){wide = h;high = w;orientation="Landscape";};
if ($fx.getParam('orientation')=="portrait"){wide = w;high = h;orientation="Portrait";};

//setup the project variables


//Set the line color
linecolor={"Hex":"#4C4638", "Name":"Mocha"};


//************* Draw the layers ************* 


sheet = []; //This will hold each layer

var px=0;var py=0;var pz=0;var prange=.1; 


//************* Basin relief: height field -> contour levels (deterministic via $fx.rand) *************

var drawareawide = wide-framewidth*2;
var drawareahigh = high-framewidth*2;
var minDim = Math.min(drawareawide, drawareahigh);

var bbox = {
    minX: framewidth,
    minY: framewidth,
    maxX: wide - framewidth,
    maxY: high - framewidth
};

// 100 units = 1 inch at size 1; the size param scales the physical piece up.
var unitsPerMM = 100*ratio/25.4;
var paperThickness = $fx.getParam('thickness');
var minWallUnits = $fx.getParam('minwall')*unitsPerMM;
var minHoleUnits2 = $fx.getParam('minhole')*unitsPerMM*unitsPerMM;

var GRID_STEP = 3;                // height field sample spacing, units
var MAX_ATTEMPTS = 8;             // bounded regeneration when a seed breaks fabrication limits
var MAX_CLEANUP_FRACTION = 0.03;  // reject when cleanup has to rewrite more than this share of the cut area
var TOP_RIM = 0.15;               // top layer's contour, as a fraction of full depth; shallower levels trace faint well tails

// Domain warp reuses the seeded Perlin generator; 2 octaves keeps it low-frequency.
noise.perlin_octaves = 2;
var WARP_NOISE_RANGE = 0.75; // sum of octave amplitudes (0.5 + 0.25)
var warpScale = $fx.getParam('warpfreq')/(minDim*6);
var warpAmp = minDim*$fx.getParam('warpamp')/100;
var sminK = $fx.getParam('smink')/100;
// Hole floor: the deepest share of every basin is flattened, and all basins go to full depth,
// so each hole ends in an opening onto the back panel instead of tapering to a point.
var holeFloor = 0.05 + ($fx.getParam('floor') - 1)/9*0.45;

// Sutherland-Hodgman clip of polygon by a half-plane (keeps the side where the site lies).
function clipHalfPlane(poly, mx, my, dx, dy) {
    var out = [];
    var n = poly.length;
    if (n < 3) return out;
    for (var i = 0; i < n; i++) {
        var s = poly[i];
        var e = poly[(i + 1) % n];
        var sd = (s.x - mx) * dx + (s.y - my) * dy;
        var ed = (e.x - mx) * dx + (e.y - my) * dy;
        if (sd <= 0) {
            if (ed <= 0) {
                out.push(e);
            } else {
                var t = sd / (sd - ed);
                out.push({x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t});
            }
        } else if (ed <= 0) {
            var t = sd / (sd - ed);
            out.push({x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t});
            out.push(e);
        }
    }
    return out;
}

function computeVoronoiCell(idx, siteList) {
    var cell = [
        {x: bbox.minX, y: bbox.minY},
        {x: bbox.maxX, y: bbox.minY},
        {x: bbox.maxX, y: bbox.maxY},
        {x: bbox.minX, y: bbox.maxY}
    ];
    var s = siteList[idx];
    for (var i = 0; i < siteList.length; i++) {
        if (i === idx) continue;
        var p = siteList[i];
        var dx = p.x - s.x;
        var dy = p.y - s.y;
        if (dx*dx + dy*dy < 1e-9) continue;
        cell = clipHalfPlane(cell, (s.x + p.x) * 0.5, (s.y + p.y) * 0.5, dx, dy);
        if (cell.length < 3) return null;
    }
    return cell;
}

function polygonCentroid(poly) {
    var cx = 0, cy = 0, area = 0;
    for (var j = 0; j < poly.length; j++) {
        var p = poly[j], q = poly[(j+1)%poly.length];
        var cross = p.x*q.y - q.x*p.y;
        area += cross;
        cx += (p.x + q.x) * cross;
        cy += (p.y + q.y) * cross;
    }
    area *= 0.5;
    if (Math.abs(area) < 1e-6) return null;
    return {x: cx / (6 * area), y: cy / (6 * area)};
}

function placeWellCenters(count, mode) {
    var pad = minDim*0.12;
    var randomPoint = function() {
        return {x: bbox.minX + pad + R.random_dec()*(drawareawide - 2*pad),
                y: bbox.minY + pad + R.random_dec()*(drawareahigh - 2*pad)};
    };
    var centers = [];
    if (mode == "phyllotaxis") {
        // Golden-angle spiral, stretched to the drawing area's proportions.
        var golden = Math.PI*(3 - Math.sqrt(5));
        var spin = R.random_dec()*Math.PI*2;
        var cx = bbox.minX + drawareawide/2, cy = bbox.minY + drawareahigh/2;
        var rx = drawareawide/2 - pad, ry = drawareahigh/2 - pad;
        for (var i = 0; i < count; i++) {
            var r = Math.sqrt((i + 0.5)/count);
            var theta = i*golden + spin;
            centers.push({x: cx + r*rx*Math.cos(theta), y: cy + r*ry*Math.sin(theta)});
        }
    } else if (mode == "poisson") {
        // Dart throwing with a shrinking radius so dense counts still fill.
        var minDist = 0.7*Math.sqrt(drawareawide*drawareahigh/count);
        var tries = 0;
        while (centers.length < count) {
            var p = randomPoint();
            var ok = true;
            for (var c = 0; c < centers.length; c++) {
                if (Math.hypot(centers[c].x - p.x, centers[c].y - p.y) < minDist) { ok = false; break; }
            }
            if (ok) centers.push(p);
            if (++tries % 200 == 0) minDist *= 0.9;
        }
    } else if (mode == "voronoi") {
        // Lloyd-relaxed random sites: even Voronoi spacing.
        for (var i = 0; i < count; i++) centers.push(randomPoint());
        for (var iter = 0; iter < 6; iter++) {
            var relaxed = [];
            for (var i = 0; i < centers.length; i++) {
                var vc = computeVoronoiCell(i, centers);
                var cc = vc ? polygonCentroid(vc) : null;
                relaxed.push(cc || centers[i]);
            }
            centers = relaxed;
        }
    } else {
        for (var i = 0; i < count; i++) centers.push(randomPoint());
    }
    return centers;
}

// Low-order harmonics on a well's outline (k = 2..5) turn an ellipse into a pebble.
// Amplitudes fall off with k and are capped so the radius never folds back on itself.
var LOBE_AMPS = [0.16, 0.13, 0.09, 0.06];

function makeLobes(blob) {
    var lobes = [];
    for (var k = 0; k < LOBE_AMPS.length; k++) {
        lobes.push({k: k + 2, a: blob*LOBE_AMPS[k]*(0.4 + R.random_dec()*0.6), p: R.random_dec()*Math.PI*2});
    }
    return lobes;
}

// With a hole floor every well goes to full depth; the draw is still taken so the rest of
// the hash's randomness doesn't shift.
function wellDepth(r) {
    return holeFloor > 0 ? 1 : 0.55 + r*0.45;
}

// Pools as people: a count of pools, kept apart so each stays its own pool.
var peopleCount = Math.max(0, Math.min(14, $fx.getParam('people') || 0));
var poolStyle = $fx.getParam('pools');
if (peopleCount > 0) poolStyle = "separate"; // one pool per person, never merged
var wellCount = peopleCount > 0 ? peopleCount : $fx.getParam('wells');
// Ocean side: every pool wears steeper on the side the waves come from.
var OCEAN_ANGLES = {top: -Math.PI/2, right: 0, bottom: Math.PI/2, left: Math.PI};
var oceanAngle = OCEAN_ANGLES.hasOwnProperty($fx.getParam('ocean')) ? OCEAN_ANGLES[$fx.getParam('ocean')] : null;
// Heart pool: the well nearest a spot near the middle.
var heartTarget = {x: bbox.minX + drawareawide*(0.5 + (R2() - 0.5)*0.4), y: bbox.minY + drawareahigh*(0.5 + (R2() - 0.5)*0.4)};

function makeWells() {
    var centers = placeWellCenters(wellCount, $fx.getParam('placement'));
    var sigmaBase = minDim*$fx.getParam('wellsize')/100;
    var aspectVar = $fx.getParam('aspectvar')/10;
    var skew = $fx.getParam('skew')/10;
    var blob = $fx.getParam('blob')/10;
    var wells = [];
    for (var i = 0; i < centers.length; i++) {
        var sx = sigmaBase*(0.75 + R.random_dec()*0.5);
        wells.push({
            cx: centers[i].x, cy: centers[i].y,
            sx: sx,
            sy: sx*(1 - aspectVar*R.random_dec()*0.7),
            rot: R.random_dec()*Math.PI,
            depth: wellDepth(R.random_dec()),
            skewAngle: R.random_dec()*Math.PI*2,
            skewStrength: skew*(0.6 + R.random_dec()*0.4),
            lobes: makeLobes(blob)
        });
    }
    if (oceanAngle !== null) {
        for (var i = 0; i < wells.length; i++) {
            var d = Math.atan2(Math.sin(wells[i].skewAngle - oceanAngle), Math.cos(wells[i].skewAngle - oceanAngle));
            wells[i].skewAngle = oceanAngle + d*0.25;
            wells[i].skewStrength = Math.max(wells[i].skewStrength, 0.5);
        }
    }
    if (heartOn && wells.length > 1) {
        var hi = 0, hd = Infinity;
        for (var i = 0; i < wells.length; i++) {
            var dd = Math.hypot(wells[i].cx - heartTarget.x, wells[i].cy - heartTarget.y);
            if (dd < hd) { hd = dd; hi = i; }
        }
        wells[hi].heart = true;
        wells[hi].sx *= 1.35; wells[hi].sy *= 1.35;
    } else if (heartOn) {
        wells[0].heart = true;
    }
    return wells;
}

// Anisotropic Gaussian well, skewed: the low point shifts toward skewAngle and the
// opposite side's radius is compressed, so contours bunch up on that steep side.
function wellValue(wx, wy, well) {
    var dx = wx - well.cx, dy = wy - well.cy;
    var c = Math.cos(-well.rot), s = Math.sin(-well.rot);
    var nx = (dx*c - dy*s)/well.sx, ny = (dx*s + dy*c)/well.sy;
    var ux = nx - well.skewStrength*0.5*Math.cos(well.skewAngle);
    var uy = ny - well.skewStrength*0.5*Math.sin(well.skewAngle);
    var phi = Math.atan2(uy, ux);
    var compression = 1 + well.skewStrength*Math.cos(phi - well.skewAngle);
    compression = Math.min(2.0, Math.max(0.5, compression));
    var lobe = 1;
    for (var k = 0; k < well.lobes.length; k++) {
        var L = well.lobes[k];
        lobe += L.a*Math.cos(L.k*phi + L.p);
    }
    var ue = Math.hypot(ux, uy)*compression/Math.max(0.5, lobe);
    var gauss = Math.exp(-0.5*ue*ue);
    if (holeFloor > 0) gauss = Math.min(1, gauss/(1 - holeFloor));
    return -well.depth*gauss;
}

function smin(a, b, k) {
    var h = Math.max(k - Math.abs(a - b), 0)/k;
    return Math.min(a, b) - h*h*k*0.25;
}

// Forces the field back to the flat rim near the frame so every contour closes inside the sheet.
// The distance to the frame is a soft minimum (rounded corners) and wanders with noise, so
// the shoreline curves instead of running parallel to the frame.
function edgeTaper(x, y) {
    var ds = [x - bbox.minX, bbox.maxX - x, y - bbox.minY, bbox.maxY - y];
    var kk = minDim*0.035, sum = 0;
    for (var i = 0; i < 4; i++) sum += Math.exp(-Math.max(0, ds[i])/kk);
    var band = minDim*0.08;
    var d = -kk*Math.log(sum);
    d += (noise.get(x*warpScale*2.5 + 11.1, y*warpScale*2.5 + 5.3, 3.7)/WARP_NOISE_RANGE - 0.5)*band*0.9;
    d = Math.min(d, Math.min(ds[0], ds[1], ds[2], ds[3])); // still zero at the frame, so every contour closes
    var t = d/band;
    if (t >= 1) return 1;
    if (t <= 0) return 0;
    return t*t*(3 - 2*t);
}

var deepestWell = -1; // index of the well dominating the last heightAt() sample

// With a hole floor, blending must not dig below the floor: the floor has to be the field's
// minimum so the first cut layer takes all of it and the back panel shows through.
// Where wells merge they dig past full depth; rather than flatten all of that into one broad
// floor, the last stretch eases into it, so the merged basin keeps a slope for the layers.
function floorClamp(h) {
    if (holeFloor <= 0) return h;
    var knee = 0.8;
    if (h >= -knee) return h;
    return -knee - (1 - knee)*Math.tanh((-h - knee)/(1 - knee));
}

function heightAt(x, y, wells, attempt) {
    var wx = x, wy = y;
    if (warpAmp > 0) {
        var nz = attempt*7.3;
        wx += (noise.get(x*warpScale, y*warpScale, nz)/WARP_NOISE_RANGE - 0.5)*2*warpAmp;
        wy += (noise.get(x*warpScale + 37.2, y*warpScale + 91.7, nz)/WARP_NOISE_RANGE - 0.5)*2*warpAmp;
    }
    if (poolLayout) return floorClamp(Math.min(poolHeight(wx, wy), 0))*edgeTaper(x, y);
    // Blend only the two deepest wells, faded in with depth: Gaussians asymptote to 0,
    // so chaining smin across every well would sink the whole flat rim, and a hard
    // on/off gate leaves a step that shallow contours zigzag along.
    var min1 = 0, min2 = 0;
    deepestWell = -1;
    for (var i = 0; i < wells.length; i++) {
        var v = wellValue(wx, wy, wells[i]);
        if (v < min1) { min2 = min1; min1 = v; deepestWell = i; }
        else if (v < min2) { min2 = v; }
    }
    var fade = Math.min(1, Math.max(0, (-min1 - 0.01)/0.1));
    fade = fade*fade*(3 - 2*fade);
    var h = min1 + fade*(smin(min1, min2, sminK) - min1);
    return floorClamp(Math.min(h, 0))*edgeTaper(x, y);
}

function buildField(wells, attempt, step) {
    step = step || GRID_STEP;
    var cols = Math.floor(drawareawide/step) + 1;
    var rows = Math.floor(drawareahigh/step) + 1;
    var stepX = drawareawide/(cols - 1), stepY = drawareahigh/(rows - 1);
    var grid = new Float64Array(cols*rows);
    var owner = new Int16Array(cols*rows);
    var hmin = 0;
    for (var j = 0; j < rows; j++) {
        for (var i = 0; i < cols; i++) {
            var v = heightAt(bbox.minX + i*stepX, bbox.minY + j*stepY, wells, attempt);
            grid[j*cols + i] = v;
            owner[j*cols + i] = deepestWell;
            if (v < hmin) hmin = v;
        }
    }
    return {cols: cols, rows: rows, stepX: stepX, stepY: stepY, grid: grid, owner: owner, hmin: hmin};
}

// Pool layout. "overlapping" uses the Gaussian wells above, free to merge. "separate" and
// "mixed" build cells instead: pool sites around a focal point, evened out into a power
// Voronoi pattern and fenced by a ring of ghost sites that shapes the cluster's outline.
// Each pool's top outline is its cell inset by half a wall, so neighbours share one thin
// wall; inside, rings blend from the cell shape at the rim toward an off-center pit. In
// "mixed", neighbouring cells of a cluster merge into one multi-pit basin.
var poolLayout = null;

function polygonArea(poly) {
    var a = 0;
    for (var j = 0; j < poly.length; j++) {
        var p = poly[j], q = poly[(j+1)%poly.length];
        a += p.x*q.y - q.x*p.y;
    }
    return Math.abs(a)/2;
}

function assignClusters(wells, style) {
    if (style == "separate") {
        for (var i = 0; i < wells.length; i++) wells[i].cluster = i;
        return;
    }
    // mixed: farthest-point seeds, each well joins its nearest seed
    var k = Math.max(2, Math.round(wells.length/3));
    var seeds = [0];
    while (seeds.length < Math.min(k, wells.length)) {
        var best = -1, bestD = -1;
        for (var i = 0; i < wells.length; i++) {
            var d = Infinity;
            for (var s = 0; s < seeds.length; s++) {
                d = Math.min(d, Math.hypot(wells[i].cx - wells[seeds[s]].cx, wells[i].cy - wells[seeds[s]].cy));
            }
            if (d > bestD) { bestD = d; best = i; }
        }
        seeds.push(best);
    }
    for (var i = 0; i < wells.length; i++) {
        var nearest = 0, nd = Infinity;
        for (var s = 0; s < seeds.length; s++) {
            var d = Math.hypot(wells[i].cx - wells[seeds[s]].cx, wells[i].cy - wells[seeds[s]].cy);
            if (d < nd) { nd = d; nearest = s; }
        }
        wells[i].cluster = nearest;
    }
}

function buildPoolLayout(wells) {
    var style = poolStyle;
    var n = wells.length;
    var edgeBand = minDim*0.06;
    // Well size sets the cluster radius: 8 -> 0.2 of the short side, 30 -> the largest that fits.
    var sizeT = Math.max(0, Math.min(1, ($fx.getParam('wellsize') - 8)/22));
    var clusterR = Math.min(minDim*(0.32 + 0.16*sizeT), minDim/2 - edgeBand);
    // On a long sheet the cluster stretches along the long side, so it fills the frame.
    var long = Math.max(drawareawide, drawareahigh)/minDim;
    var stretch = Math.min(1.3, Math.sqrt(long));
    var stX = drawareawide >= drawareahigh ? stretch : 1, stY = drawareawide >= drawareahigh ? 1 : stretch;
    var spacing = clusterR*1.8/Math.sqrt(n);
    var innerR = Math.max(spacing*0.5, clusterR - spacing/2);

    // Focal point: off-center but keeping the whole cluster on the sheet.
    var cx = bbox.minX + drawareawide/2, cy = bbox.minY + drawareahigh/2;
    var slackX = Math.max(0, drawareawide/2 - clusterR*stX - edgeBand);
    var slackY = Math.max(0, drawareahigh/2 - clusterR*stY - edgeBand);
    var focus = {x: cx + (R.random_dec()*2 - 1)*slackX*0.6, y: cy + (R.random_dec()*2 - 1)*slackY*0.6};

    // Size hierarchy: even, large in the middle, or small in the middle.
    var sizeMode = R.random_int(0, 2);
    var golden = Math.PI*(3 - Math.sqrt(5));
    var spin = R.random_dec()*Math.PI*2;
    var sites = [];
    for (var i = 0; i < n; i++) {
        var t = n > 1 ? i/(n - 1) : 0;
        var size = sizeMode == 0 ? 1 : sizeMode == 1 ? 1.3 - 0.6*t : 0.7 + 0.6*t;
        var rad = innerR*Math.sqrt((i + 0.5)/n);
        sites.push({x: focus.x + rad*stX*Math.cos(i*golden + spin), y: focus.y + rad*stY*Math.sin(i*golden + spin),
                    w: (size - 1)*spacing*spacing*0.5 + (wells[i].heart ? spacing*spacing*0.45 : 0), real: true, index: i, well: wells[i]});
    }
    var ringR = innerR + spacing;
    var ghostCount = Math.max(6, Math.round(2*Math.PI*ringR/spacing));
    var p2 = R.random_dec()*Math.PI*2, p3 = R.random_dec()*Math.PI*2;
    var a2 = 0.12*R.random_dec(), a3 = 0.08*R.random_dec();
    var all = sites.slice();
    for (var g = 0; g < ghostCount; g++) {
        var th = g/ghostCount*Math.PI*2 + spin;
        var gr = ringR*(1 + a2*Math.sin(2*th + p2) + a3*Math.sin(3*th + p3));
        all.push({x: focus.x + gr*stX*Math.cos(th), y: focus.y + gr*stY*Math.sin(th), w: 0, real: false});
    }

    // Lloyd relaxation of the real sites (ghosts stay put) for an even cell pattern.
    for (var iter = 0; iter < 6; iter++) {
        for (var i = 0; i < n; i++) {
            var cell = computeVoronoiCell(i, all);
            var c = cell ? polygonCentroid(cell) : null;
            if (c) { sites[i].x = c.x; sites[i].y = c.y; }
        }
    }

    for (var i = 0; i < n; i++) { wells[i].cx = sites[i].x; wells[i].cy = sites[i].y; }
    assignClusters(wells, style);
    var clusters = {};
    for (var i = 0; i < n; i++) {
        var site = sites[i], well = wells[i];
        site.cluster = well.cluster;
        site.depth = well.depth;
        // Pit sits off-center toward skewAngle, so rings bunch against the near wall.
        var cell = computeVoronoiCell(i, all);
        var cellR = cell ? Math.sqrt(polygonArea(cell)/Math.PI) : spacing/2;
        site.pitX = site.x + well.skewStrength*0.75*cellR*Math.cos(well.skewAngle);
        site.pitY = site.y + well.skewStrength*0.75*cellR*Math.sin(well.skewAngle);
        (clusters[site.cluster] || (clusters[site.cluster] = [])).push(site);
    }
    var dmax = 0;
    for (var i = 0; i < n; i++) dmax = Math.max(dmax, sites[i].depth);
    return {
        all: all, clusters: clusters, style: style, spacing: spacing,
        wall: Math.max(minWallUnits*1.5, minDim*0.012),
        round: spacing*0.08,
        topH: TOP_RIM*dmax,
        focus: focus, sizeMode: sizeMode
    };
}

// Height inside the pool layout. The cell boundary distance is a soft-min over bisectors
// with every site outside the owner's cluster (rounding the corners); in "mixed" it uses a
// fixed spacing denominator so it stays continuous across cells of one cluster.
function poolHeight(x, y) {
    var L = poolLayout, all = L.all;
    var owner = null, best = Infinity;
    for (var i = 0; i < all.length; i++) {
        var pd = (x - all[i].x)*(x - all[i].x) + (y - all[i].y)*(y - all[i].y) - all[i].w;
        if (pd < best) { best = pd; owner = all[i]; }
    }
    deepestWell = -1;
    if (!owner.real) return 0;
    deepestWell = owner.index;
    var separate = L.style == "separate";
    var m = Infinity, dists = [];
    for (var i = 0; i < all.length; i++) {
        var b = all[i];
        if (b.real && b.cluster === owner.cluster) continue;
        var pdb = (x - b.x)*(x - b.x) + (y - b.y)*(y - b.y) - b.w;
        var denom = separate ? 2*Math.hypot(b.x - owner.x, b.y - owner.y) : 2*L.spacing;
        var d = (pdb - best)/denom;
        dists.push(d);
        if (d < m) m = d;
    }
    var sum = 0;
    for (var i = 0; i < dists.length; i++) sum += Math.exp(-(dists[i] - m)/L.round);
    var g = m - L.round*Math.log(sum) - L.wall/2;
    if (g <= 0) return -L.topH*Math.max(0, 1 + g/(L.wall/2));
    // Several pits in one mixed basin blend with smin, faded in from the rim: at the rim all
    // members are equal and a full smin would step the height right where the top layer cuts.
    var members = L.clusters[owner.cluster];
    var hard = 0, soft = 0;
    for (var k = 0; k < members.length; k++) {
        var s = members[k];
        var q = g/(g + Math.hypot(x - s.pitX, y - s.pitY));
        if (holeFloor > 0) q = Math.min(1, q/(1 - holeFloor));
        var hm = -(L.topH + (s.depth - L.topH)*q);
        hard = k == 0 ? hm : Math.min(hard, hm);
        soft = k == 0 ? hm : smin(soft, hm, sminK);
    }
    var fade = Math.min(1, g/(L.spacing*0.15));
    fade = fade*fade*(3 - 2*fade);
    return hard + fade*(soft - hard);
}

// Marching squares -> closed rings in Clipper integer space. Crossings are keyed by grid
// edge id so neighbouring cells share exact endpoints and every ring closes.
function contourRings(field, T) {
    var cols = field.cols, rows = field.rows, g = field.grid;
    var edgePts = new Map();
    function edgePoint(id) {
        var p = edgePts.get(id);
        if (p) return p;
        var node = id >> 1;
        var i = node % cols, j = (node - i)/cols;
        var a = g[node], b, x, y;
        if (id & 1) { // vertical edge (i,j)-(i,j+1)
            b = g[node + cols];
            x = bbox.minX + i*field.stepX;
            y = bbox.minY + (j + (T - a)/(b - a))*field.stepY;
        } else {      // horizontal edge (i,j)-(i+1,j)
            b = g[node + 1];
            x = bbox.minX + (i + (T - a)/(b - a))*field.stepX;
            y = bbox.minY + j*field.stepY;
        }
        p = {X: Math.round(x*CLIP_SCALE), Y: Math.round(y*CLIP_SCALE)};
        edgePts.set(id, p);
        return p;
    }
    var segs = [];
    var edgeSegs = new Map();
    function addSeg(e1, e2) {
        var k = segs.length;
        segs.push([e1, e2]);
        (edgeSegs.get(e1) || edgeSegs.set(e1, []).get(e1)).push(k);
        (edgeSegs.get(e2) || edgeSegs.set(e2, []).get(e2)).push(k);
    }
    for (var j = 0; j < rows - 1; j++) {
        for (var i = 0; i < cols - 1; i++) {
            var n = j*cols + i;
            var tl = g[n], tr = g[n + 1], bl = g[n + cols], br = g[n + cols + 1];
            var code = (bl < T ? 1 : 0) | (br < T ? 2 : 0) | (tr < T ? 4 : 0) | (tl < T ? 8 : 0);
            if (code === 0 || code === 15) continue;
            var eT = n*2, eB = (n + cols)*2, eL = n*2 + 1, eR = (n + 1)*2 + 1;
            var centerIn = (tl + tr + bl + br)/4 < T;
            switch (code) {
                case 1: case 14: addSeg(eL, eB); break;
                case 2: case 13: addSeg(eB, eR); break;
                case 3: case 12: addSeg(eL, eR); break;
                case 4: case 11: addSeg(eR, eT); break;
                case 6: case 9:  addSeg(eB, eT); break;
                case 7: case 8:  addSeg(eL, eT); break;
                case 5:  // bl + tr inside
                    if (centerIn) { addSeg(eL, eT); addSeg(eB, eR); } else { addSeg(eL, eB); addSeg(eR, eT); }
                    break;
                case 10: // br + tl inside
                    if (centerIn) { addSeg(eL, eB); addSeg(eR, eT); } else { addSeg(eL, eT); addSeg(eB, eR); }
                    break;
            }
        }
    }
    var used = new Uint8Array(segs.length);
    var rings = [];
    for (var s = 0; s < segs.length; s++) {
        if (used[s]) continue;
        var ring = [];
        var startEdge = segs[s][0], edge = segs[s][1], cur = s;
        used[cur] = 1;
        ring.push(edgePoint(startEdge));
        while (edge !== startEdge) {
            ring.push(edgePoint(edge));
            var pair = edgeSegs.get(edge);
            var next = pair[0] === cur ? pair[1] : pair[0];
            if (next === undefined || used[next]) break;
            used[next] = 1;
            edge = segs[next][0] === edge ? segs[next][1] : segs[next][0];
            cur = next;
        }
        if (ring.length >= 3) rings.push(ring);
    }
    return rings;
}

function clipperUnion(paths, fillType) {
    var c = new ClipperLib.Clipper();
    c.AddPaths(paths, ClipperLib.PolyType.ptSubject, true);
    var sol = new ClipperLib.Paths();
    c.Execute(ClipperLib.ClipType.ctUnion, sol, fillType, fillType);
    return sol;
}

function clipperOffset(paths, delta) {
    var co = new ClipperLib.ClipperOffset(2, 0.25*CLIP_SCALE);
    co.AddPaths(paths, ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
    var sol = new ClipperLib.Paths();
    co.Execute(sol, delta*CLIP_SCALE);
    return sol;
}

function netArea(paths) {
    var a = 0;
    for (var i = 0; i < paths.length; i++) a += ClipperLib.Clipper.Area(paths[i]);
    return a/(CLIP_SCALE*CLIP_SCALE);
}

// Region of the sheet below height T (what gets cut), cleaned for the laser:
// opening drops cut slivers narrower than the min wall, closing fills material walls
// thinner than it, holes under the min area are dropped, and every island is cut away
// so the sheet stays one connected piece (an island is material the cut fully encloses).
function levelRegion(field, T) {
    return cleanRegion(clipperUnion(contourRings(field, T), ClipperLib.PolyFillType.pftEvenOdd));
}

function cleanRegion(raw) {
    var half = minWallUnits/2;
    var opened = clipperOffset(clipperOffset(raw, -half), half);
    var closed = clipperOffset(clipperOffset(opened, half), -half);
    var kept = [];
    var report = {rawArea: netArea(raw), holes: 0, islands: 0, droppedArea: 0, islandArea: 0};
    for (var i = 0; i < closed.length; i++) {
        var a = ClipperLib.Clipper.Area(closed[i])/(CLIP_SCALE*CLIP_SCALE);
        if (a < 0) {
            report.islands++;
            report.islandArea -= a;
        } else if (a < minHoleUnits2) {
            report.holes++;
            report.droppedArea += a;
        } else {
            kept.push(closed[i]);
        }
    }
    report.sliverArea = Math.max(0, report.rawArea - netArea(opened));
    report.wallArea = Math.max(0, netArea(closed) - netArea(opened));
    return {paths: clipperUnion(kept, ClipperLib.PolyFillType.pftPositive), report: report};
}

// Tightest in-plan ledge between consecutive layers, from the field's steepest slope.
function tightestLedgeMM(field) {
    var mmPerUnit = 1/unitsPerMM;
    var mmPerHeight = (stacks - 1)*paperThickness/(-field.hmin*(1 - TOP_RIM));
    var worst = Infinity;
    var g = field.grid, cols = field.cols;
    for (var j = 1; j < field.rows - 1; j++) {
        for (var i = 1; i < cols - 1; i++) {
            var n = j*cols + i;
            if (g[n] > -1e-4) continue;
            var gx = (g[n + 1] - g[n - 1])/(2*field.stepX);
            var gy = (g[n + cols] - g[n - cols])/(2*field.stepY);
            var slope = Math.hypot(gx, gy)*mmPerHeight/mmPerUnit;
            if (slope > 1e-9) worst = Math.min(worst, paperThickness/slope);
        }
    }
    return worst;
}

// Level z (1..stacks-1) cuts everything below its threshold; layer 0 stays a solid back panel.
// Thresholds are evenly spaced from the deepest point up to TOP_RIM of full depth.
// Halfway between even steps in height and even steps in area, so steep walls and broad
// flats both get their share of layers.
var levelQuantiles = null;
function levelThreshold(hmin, z) {
    var f = z/(stacks - 1);
    var lin = hmin*(1 - f*(1 - TOP_RIM));
    if (!levelQuantiles || levelQuantiles.length < 2) return lin;
    var q = levelQuantiles[Math.min(levelQuantiles.length - 1, Math.floor(f*(levelQuantiles.length - 1)))];
    return 0.5*lin + 0.5*q;
}

function buildLevels(field) {
    var top = field.hmin*TOP_RIM, vals = [];
    for (var n = 0; n < field.grid.length; n++) if (field.grid[n] < top) vals.push(field.grid[n]);
    vals.sort(function(a, b){ return a - b; });
    levelQuantiles = vals.length ? vals : null;
    if (levelQuantiles) levelQuantiles[levelQuantiles.length - 1] = top;
    var levels = [null];
    for (var z = 1; z < stacks; z++) {
        levels.push(levelRegion(field, levelThreshold(field.hmin, z)));
    }
    return levels;
}

function mm2(unitsSq) { return (unitsSq/(unitsPerMM*unitsPerMM)).toFixed(1); }

var basin = null;
for (var attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    var wells = makeWells();
    poolLayout = poolStyle == "overlapping" ? null : buildPoolLayout(wells);
    if (poolLayout) console.log('[basins] ' + poolLayout.style + ' pools: ' + wells.length + ' cells around (' + Math.round(poolLayout.focus.x) + ',' + Math.round(poolLayout.focus.y) + '), size mode ' + ['even', 'large center', 'small center'][poolLayout.sizeMode]);
    var field = buildField(wells, attempt);
    var levels = buildLevels(field);

    var totalCut = 0, totalAltered = 0, problems = [];
    for (var z = 1; z < stacks; z++) {
        var r = levels[z].report;
        totalCut += r.rawArea;
        totalAltered += r.sliverArea + r.wallArea + r.droppedArea;
        var bits = [];
        if (r.wallArea > 1) bits.push('thin walls filled ' + mm2(r.wallArea) + 'mm²');
        if (r.sliverArea > 1) bits.push('slivers removed ' + mm2(r.sliverArea) + 'mm²');
        if (r.holes) bits.push(r.holes + ' hole(s) under min area');
        if (r.islands) bits.push(r.islands + ' floating island(s) cut away, ' + mm2(r.islandArea) + 'mm²');
        if (bits.length) problems.push('layer ' + z + ': ' + bits.join(', '));
    }
    var alteredFraction = totalCut > 0 ? totalAltered/totalCut : 1;
    var candidate = {wells: wells, field: field, levels: levels, attempt: attempt + 1, alteredFraction: alteredFraction};
    if (!basin || alteredFraction < basin.alteredFraction) basin = candidate;

    if (totalCut <= 0) {
        console.log('[basins] attempt ' + (attempt + 1) + ' rejected: no basin reaches the top layer');
        continue;
    }
    if (alteredFraction <= MAX_CLEANUP_FRACTION) {
        console.log('[basins] attempt ' + (attempt + 1) + ' accepted: cleanup altered ' + (alteredFraction*100).toFixed(1) + '% of cut area' + (problems.length ? ' (' + problems.join('; ') + ')' : ''));
        basin = candidate;
        break;
    }
    console.log('[basins] attempt ' + (attempt + 1) + ' rejected: cleanup altered ' + (alteredFraction*100).toFixed(1) + '% of cut area, limit ' + (MAX_CLEANUP_FRACTION*100) + '% (' + problems.join('; ') + ')');
    if (attempt == MAX_ATTEMPTS - 1) {
        console.log('[basins] no attempt within limits; using attempt ' + basin.attempt + ' (' + (basin.alteredFraction*100).toFixed(1) + '% altered), cleaned geometry still meets wall/area minimums');
    }
}
console.log('[basins] ' + basin.wells.length + ' wells, ' + $fx.getParam('placement') + ' placement, tightest ledge ' + tightestLedgeMM(basin.field).toFixed(2) + 'mm');


//************* Story: heart pool, life and light on the floors, channels, tide line, rock texture *************
// Everything here edits the cleaned levels after a basin is accepted. Each addition is a cut
// that is simply connected and kept clear of every other cut on its layer, so no layer gains
// an island; each touched layer is run through cleanRegion again as a backstop.

function clipOp(a, b, type) {
    var c = new ClipperLib.Clipper();
    c.AddPaths(a, ClipperLib.PolyType.ptSubject, true);
    if (b && b.length) c.AddPaths(b, ClipperLib.PolyType.ptClip, true);
    var sol = new ClipperLib.Paths();
    c.Execute(type, sol, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
    return sol;
}
function cUnion(a, b) { return clipOp(a, b, ClipperLib.ClipType.ctUnion); }
function cDiff(a, b) { return clipOp(a, b, ClipperLib.ClipType.ctDifference); }
function cInter(a, b) { return clipOp(a, b, ClipperLib.ClipType.ctIntersection); }
function toClip(pts) { return pts.map(function(p){ return {X: Math.round(p.x*CLIP_SCALE), Y: Math.round(p.y*CLIP_SCALE)}; }); }
function strokePath(pts, width) {
    var co = new ClipperLib.ClipperOffset(2, 0.25*CLIP_SCALE);
    co.AddPath(toClip(pts), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenRound);
    var sol = new ClipperLib.Paths();
    co.Execute(sol, width/2*CLIP_SCALE);
    return sol;
}
function insidePath(path, x, y) { return ClipperLib.Clipper.PointInPolygon({X: Math.round(x*CLIP_SCALE), Y: Math.round(y*CLIP_SCALE)}, path) != 0; }
function insideAny(paths, x, y) { for (var i = 0; i < paths.length; i++) if (insidePath(paths[i], x, y)) return true; return false; }
function holeCount(paths) { var n = 0; for (var i = 0; i < paths.length; i++) if (ClipperLib.Clipper.Area(paths[i]) < 0) n++; return n; }
function bigPieces(paths, minArea) { return paths.filter(function(p){ return ClipperLib.Clipper.Area(p)/(CLIP_SCALE*CLIP_SCALE) >= minArea; }); }
function inradius(path, maxR) {
    var lo = 0, hi = maxR;
    for (var it = 0; it < 8; it++) { var mid = (lo + hi)/2; if (clipperOffset([path], -mid).length) lo = mid; else hi = mid; }
    return lo;
}
function poleOf(path, r) {
    var core = clipperOffset([path], -r*0.9);
    if (!core.length) core = [path];
    var best = core[0], ba = 0;
    for (var i = 0; i < core.length; i++) { var a = Math.abs(ClipperLib.Clipper.Area(core[i])); if (a > ba) { ba = a; best = core[i]; } }
    var sx = 0, sy = 0;
    for (var i = 0; i < best.length; i++) { sx += best[i].X; sy += best[i].Y; }
    var p = {x: sx/best.length/CLIP_SCALE, y: sy/best.length/CLIP_SCALE};
    if (!insidePath(path, p.x, p.y)) p = {x: best[0].X/CLIP_SCALE, y: best[0].Y/CLIP_SCALE};
    return p;
}
function polar(cx, cy, n, rf) {
    var pts = [];
    for (var i = 0; i < n; i++) { var th = i/n*Math.PI*2; var r = rf(th); pts.push({x: cx + r*Math.cos(th), y: cy + r*Math.sin(th)}); }
    return [toClip(pts)];
}
function rounded(paths, d) { return clipperOffset(clipperOffset(paths, -d), d); }

// The lowest sample each well owns: where its pool bottoms out.
function wellPits(field, n) {
    var pits = [];
    for (var i = 0; i < n; i++) pits.push(null);
    for (var j = 0; j < field.rows; j++) for (var i = 0; i < field.cols; i++) {
        var k = j*field.cols + i, o = field.owner[k];
        if (o < 0 || o >= n) continue;
        var v = field.grid[k];
        if (!pits[o] || v < pits[o].h) pits[o] = {x: bbox.minX + i*field.stepX, y: bbox.minY + j*field.stepY, h: v};
    }
    return pits;
}

// Creatures, each one simply connected cut centered on (cx, cy) inside radius R.
function starfish(cx, cy, R, rot) {
    var lens = []; for (var k = 0; k < 5; k++) lens.push(0.82 + R2()*0.18);
    var curl = (R2() - 0.5)*0.5;
    return rounded(polar(cx, cy, 200, function(th){
        var phi = th - rot;
        var k = ((Math.round(phi*5/(Math.PI*2)) % 5) + 5) % 5;
        var arm = Math.pow((1 + Math.cos(5*phi + curl*Math.sin(5*phi)))/2, 2.4);
        return R*(0.26 + 0.74*lens[k]*arm);
    }), minWallUnits*0.5);
}
function anemone(cx, cy, R, rot) {
    var mw = minWallUnits;
    var r0 = R*0.34, tw = Math.max(mw*1.3, R*0.15);
    var n = Math.max(6, Math.min(14, Math.floor(Math.PI*2*R*0.9/(tw + mw*1.7))));
    var swirl = (R2() < 0.5 ? -1 : 1)*(0.25 + R2()*0.25);
    var out = polar(cx, cy, 60, function(){ return r0; });
    for (var t = 0; t < n; t++) {
        var base = rot + t/n*Math.PI*2, pts = [];
        var len = R*(0.88 + R2()*0.12) - tw/2;
        for (var s = 0; s <= 8; s++) {
            var f = s/8, r = r0*0.5 + (len - r0*0.5)*f, a = base + swirl*f*f;
            pts.push({x: cx + r*Math.cos(a), y: cy + r*Math.sin(a)});
        }
        out = cUnion(out, strokePath(pts, tw));
    }
    return out;
}
function shell(cx, cy, R, rot) {
    var mw = minWallUnits;
    var w0 = Math.max(mw*1.2, R*0.09), w1 = w0*1.5, gap = mw*1.7;
    var c = (w1 + gap)/(Math.PI*2);
    var th0 = Math.PI*1.2, thMax = (R - w1/2)/c;
    if (thMax < th0 + Math.PI*2) return [];
    var dir = R2() < 0.5 ? -1 : 1, out = [], prev = null, steps = Math.ceil((thMax - th0)/0.12);
    for (var s = 0; s <= steps; s++) {
        var th = th0 + (thMax - th0)*s/steps, r = c*th;
        var p = {x: cx + r*Math.cos(dir*th + rot), y: cy + r*Math.sin(dir*th + rot)};
        if (prev) out = cUnion(out, strokePath([prev, p], w0 + (w1 - w0)*s/steps));
        prev = p;
    }
    return out;
}
function fishShape(cx, cy, L, a) {
    var ca = Math.cos(a), sa = Math.sin(a), pts = [];
    var tf = function(x, y){ return {x: cx + x*ca - y*sa, y: cy + x*sa + y*ca}; };
    for (var i = 0; i < 40; i++) { var t = i/40*Math.PI*2; pts.push(tf(0.08*L + 0.36*L*Math.cos(t), 0.18*L*Math.sin(t)*(Math.cos(t) > 0 ? 1 : 0.85))); }
    var body = [toClip(pts)];
    var tail = [toClip([tf(-0.2*L, 0), tf(-0.5*L, 0.2*L), tf(-0.42*L, 0), tf(-0.5*L, -0.2*L)])];
    return rounded(cUnion(body, tail), minWallUnits*0.4);
}
function fishSchool(cx, cy, R, rot) {
    var mw = minWallUnits, L = R/1.15;
    if (L < mw*6) return fishShape(cx, cy, Math.min(R*1.7, R*2 - mw), rot);
    var ca = Math.cos(rot), sa = Math.sin(rot), out = [];
    var spots = [[0.3, 0], [-0.5, 0.62], [-0.5, -0.62]];
    for (var i = 0; i < spots.length; i++) {
        var x = spots[i][0]*L, y = spots[i][1]*L;
        out = cUnion(out, fishShape(cx + x*ca - y*sa, cy + x*sa + y*ca, L*(0.9 + R2()*0.1), rot + (R2() - 0.5)*0.25));
    }
    return out;
}
var CREATURES = [["starfish", starfish], ["anemone", anemone], ["shell", shell], ["fish", fishSchool]];

// Sand ripples: dashed wavy slots across a floor, parallel to the shore.
function ripplesIn(region, avoid, angle) {
    var mw = minWallUnits, sw = mw*1.25, sp = sw + mw*3.4;
    var room = cDiff(clipperOffset(region, -mw*1.8), avoid);
    if (!room.length) return [];
    var b = ClipperLib.Clipper.GetBounds(region);
    var cx = (b.left + b.right)/2/CLIP_SCALE, cy = (b.top + b.bottom)/2/CLIP_SCALE;
    var half = Math.hypot(b.right - b.left, b.bottom - b.top)/2/CLIP_SCALE + sp;
    var ca = Math.cos(angle), sa = Math.sin(angle);
    var kf = (Math.PI*2)/(sp*(3 + R2()*2)), amp = Math.min(0.45/kf, sp*0.6), ph = R2()*Math.PI*2;
    var slots = [];
    for (var v = -half; v <= half; v += sp) {
        var u = -half + R2()*sp*2;
        ph += 0.35;
        while (u < half) {
            var len = sw*(5 + R2()*9), pts = [];
            for (var t = 0; t <= len; t += Math.max(2, sw*0.5)) {
                var uu = u + t, vv = v + amp*Math.sin(uu*kf + ph);
                pts.push({x: cx + uu*ca - vv*sa, y: cy + uu*sa + vv*ca});
            }
            if (pts.length > 1) slots = slots.concat(strokePath(pts, sw));
            u += len + sw + mw*(2 + R2()*4);
        }
    }
    return bigPieces(cInter(cUnion(slots, []), room), minHoleUnits2*1.2);
}

var storyLog = [];
function applyStory(basin) {
    var L = basin.levels, mw = minWallUnits, top = stacks - 1;
    var touched = {};
    var pits = wellPits(basin.field, basin.wells.length);
    var heartPit = null;
    for (var i = 0; i < basin.wells.length; i++) if (basin.wells[i].heart && pits[i]) heartPit = pits[i];

    // 1. Heart pool: the bottom layers stay solid everywhere but under the heart pool.
    if (accentLayers > 0 && heartPit) {
        // Where wells merge, the heart's floor is limited to the heart well's own basin.
        var own = null;
        if (!poolLayout) {
            var hw = basin.wells.filter(function(w){ return w.heart; });
            own = buildField(hw, basin.attempt - 1);
        }
        for (var z = 1; z <= accentLayers && z < top; z++) {
            var keep = L[z].paths.filter(function(p){ return insidePath(p, heartPit.x, heartPit.y); });
            if (own && keep.length) {
                var T = levelThreshold(basin.field.hmin, z);
                var ownR = clipperUnion(contourRings(own, T), ClipperLib.PolyFillType.pftEvenOdd);
                keep = cInter(keep, ownR);
                keep = keep.filter(function(p){ return insidePath(p, heartPit.x, heartPit.y); });
            }
            if (keep.length || z > 1) { L[z].paths = keep; touched[z] = 1; }
        }
        storyLog.push('heart pool at (' + Math.round(heartPit.x) + ',' + Math.round(heartPit.y) + '), accent ' + accentColor.Name + ' on ' + accentLayers + ' layer(s)');
    }

    // 2. Floors. A creature or rippled light is cut down through the layers under a flat
    // surface to the deep color. First choice is a wide step that is already there; a pool
    // with no step wide enough gets its lowest steps merged into one flat floor instead.
    // Only surfaces whose color differs from the deep layer's are used, so the cuts read.
    var deep = accentLayers;
    var cap = deep + Math.max(2, Math.floor((top - deep)*0.45));
    var floorTop = -1;
    for (var z = deep + 1; z <= cap; z++) { if (colors[z].Hex != colors[deep].Hex) { floorTop = z; break; } }
    if (floorTop < 0) floorTop = deep + 2;
    // Creatures go all the way to the back panel: with a heart pool they show its accent,
    // the one color found nowhere else, so they can sit on the deep floor itself.
    var lifeTop = -1;
    for (var z = 1; z <= cap; z++) { if (colors[z].Hex != colors[0].Hex) { lifeTop = z; break; } }
    if (lifeTop < 0) lifeTop = floorTop;
    var lifeN = {none: 0, one: 1, few: 3}[$fx.getParam('life')] || 0;
    var ripplesOn = $fx.getParam('ripples') == "ripples";
    var rippleAngle = oceanAngle !== null ? oceanAngle + Math.PI/2 : R2()*Math.PI;
    var addCut = function(zTop, cut, z0){ for (var z = (z0 || deep + 1); z <= zTop; z++) { L[z].paths = cUnion(L[z].paths, cut); touched[z] = 1; } };
    var diskAt = function(x, y, r){ return polar(x, y, 32, function(){ return r; }); };
    if ((lifeN || ripplesOn) && Math.min(floorTop, lifeTop) < top - 1) {
        // Wide steps: the visible surface of layer z is what layer z+1 cuts and layer z keeps.
        var steps = [];
        for (var z = Math.min(floorTop, lifeTop); z <= cap && z < top - 1; z++) {
            var surf = cDiff(L[z + 1].paths, L[z].paths);
            if (surf.length) steps.push({z: z, paths: surf});
        }
        var spots = [], needR = mw*7;
        for (var s = 0; s < steps.length; s++) {
            var core = clipperOffset(steps[s].paths, -needR);
            for (var c = 0; c < core.length; c++) {
                if (ClipperLib.Clipper.Area(core[c]) <= 0) continue;
                var pole = poleOf(core[c], 0);
                if (!insideAny(steps[s].paths, pole.x, pole.y)) continue;
                var lo = needR*0.8, hi = minDim*0.2;
                for (var it = 0; it < 7; it++) { var mid = (lo + hi)/2; if (cDiff(diskAt(pole.x, pole.y, mid), steps[s].paths).length) hi = mid; else lo = mid; }
                spots.push({x: pole.x, y: pole.y, r: lo, z: steps[s].z, region: steps[s].paths});
            }
        }
        spots.sort(function(a, b){ return b.r - a.r; });
        var placed = [], used = {}, lifeCut = [];
        var makeCreature = function(x, y, Rc, region){
            var pick = Math.floor(R2()*CREATURES.length), tries = 0;
            while (used[CREATURES[pick][0]] && tries++ < CREATURES.length) pick = (pick + 1) % CREATURES.length;
            var shape = cInter(CREATURES[pick][1](x, y, Rc, R2()*Math.PI*2), clipperOffset(region, -mw*1.5));
            if (!shape.length || holeCount(shape)) return null;
            used[CREATURES[pick][0]] = 1;
            return {name: CREATURES[pick][0], shape: shape};
        };
        for (var s = 0; s < spots.length && placed.length < lifeN; s++) {
            var sp = spots[s], clash = false;
            if (sp.z < lifeTop) continue;
            for (var k = 0; k < placed.length; k++) if (Math.hypot(placed[k].x - sp.x, placed[k].y - sp.y) < placed[k].r + sp.r + mw*4) clash = true;
            if (clash) continue;
            var Rc = Math.min(sp.r - mw*1.5, minDim*0.075);
            var cr = makeCreature(sp.x, sp.y, Rc, sp.region);
            if (!cr) continue;
            placed.push({x: sp.x, y: sp.y, r: Rc});
            addCut(sp.z, cr.shape, 1); lifeCut = lifeCut.concat(cr.shape);
            storyLog.push(cr.name + ' on the layer ' + sp.z + ' step, ' + (2*Rc/unitsPerMM).toFixed(0) + 'mm across');
        }
        var avoid = lifeCut.length ? clipperOffset(lifeCut, mw*2) : [];
        // Pools with no wide step: merge their lowest steps into a floor, when life still needs a home.
        var floors = [];
        if (placed.length < lifeN || ripplesOn) {
            for (var lc = floorTop + 1; lc <= Math.min(top - 1, cap + 1); lc++) {
                L[lc].paths.forEach(function(p){
                    if (ClipperLib.Clipper.Area(p) <= 0) return;
                    if (heartPit && insidePath(p, heartPit.x, heartPit.y)) return;
                    for (var c = 0; c < floors.length; c++) if (insidePath(p, floors[c].pole.x, floors[c].pole.y)) return;
                    for (var k = 0; k < placed.length; k++) if (insidePath(p, placed[k].x, placed[k].y)) return;
                    var r = inradius(p, minDim*0.3);
                    if (r < mw*6.5) return;
                    floors.push({path: p, level: lc, r: r, pole: poleOf(p, r)});
                });
            }
            floors.sort(function(a, b){ return b.r - a.r; });
        }
        var rippleFloors = 0;
        for (var c = 0; c < floors.length; c++) {
            var f = floors[c], cut = [];
            var wantsLife = placed.length < lifeN && f.r >= mw*7;
            if (!wantsLife && rippleFloors >= 5) continue; // rippled light in a few pools, not all of them
            if (!wantsLife) rippleFloors++;
            if (placed.length < lifeN && f.r >= mw*7) {
                var Rc = Math.min(f.r - mw*1.8, minDim*0.075);
                var cr = makeCreature(f.pole.x, f.pole.y, Rc, [f.path]);
                if (cr) { cut = cr.shape; placed.push({x: f.pole.x, y: f.pole.y, r: Rc}); storyLog.push(cr.name + ' on a merged floor at layer ' + (f.level - 1) + ', ' + (2*Rc/unitsPerMM).toFixed(0) + 'mm across'); }
            }
            var life = cut;
            if (ripplesOn) cut = cUnion(cut, ripplesIn([f.path], cut.length ? clipperOffset(cut, mw*2) : [], rippleAngle));
            if (!cut.length) continue;
            for (var z = deep + 1; z < f.level; z++) { L[z].paths = cUnion(cDiff(L[z].paths, [f.path]), cut); touched[z] = 1; }
            if (life.length) addCut(deep, life, 1);
            avoid = cUnion(avoid, clipperOffset([f.path], mw*2));
        }
        // Rippled light on the widest remaining steps.
        if (ripplesOn) {
            var nR = 0;
            for (var s = 0; s < steps.length; s++) {
                if (steps[s].z < floorTop) continue;
                var region = cDiff(steps[s].paths, avoid);
                var room = clipperOffset(region, -mw*4);
                if (!room.length || netArea(room) < minDim*minDim*0.004) continue;
                var rp = ripplesIn(region, [], rippleAngle);
                if (rp.length) { addCut(steps[s].z, rp); nR++; avoid = cUnion(avoid, clipperOffset(region, mw*2)); }
            }
            storyLog.push('ripples on ' + nR + ' step(s) and ' + rippleFloors + ' floor(s)');
        }
    }

    // 3. Channels: shallow troughs joining pools on the top layers, along a spanning tree so
    // the cut never closes a loop.
    var chMode = $fx.getParam('channels');
    var extrasTop = [];
    if (chMode != "none") {
        var nodes = [];
        for (var i = 0; i < pits.length; i++) {
            if (!pits[i]) continue;
            var comp = -1;
            for (var p = 0; p < L[top].paths.length; p++) if (insidePath(L[top].paths[p], pits[i].x, pits[i].y)) { comp = p; break; }
            if (comp < 0) continue;
            var seen = false;
            for (var k = 0; k < nodes.length; k++) if (nodes[k].comp == comp) { seen = true; if (pits[i].h < nodes[k].h) { nodes[k].x = pits[i].x; nodes[k].y = pits[i].y; nodes[k].h = pits[i].h; } }
            if (!seen) nodes.push({comp: comp, x: pits[i].x, y: pits[i].y, h: pits[i].h});
        }
        var edges = [];
        if (nodes.length > 1) {
            var inTree = [0], rest = []; for (var k = 1; k < nodes.length; k++) rest.push(k);
            while (rest.length) {
                var bi = -1, bj = -1, bd = Infinity;
                for (var a = 0; a < inTree.length; a++) for (var b = 0; b < rest.length; b++) {
                    var d = Math.hypot(nodes[inTree[a]].x - nodes[rest[b]].x, nodes[inTree[a]].y - nodes[rest[b]].y);
                    if (d < bd) { bd = d; bi = inTree[a]; bj = b; }
                }
                edges.push({a: bi, b: rest[bj], d: bd}); inTree.push(rest[bj]); rest.splice(bj, 1);
            }
            if (chMode == "pairs") {
                edges.sort(function(x, y){ return x.d - y.d; });
                var paired = {}, keepE = [];
                for (var e = 0; e < edges.length; e++) if (!paired[edges[e].a] && !paired[edges[e].b]) { paired[edges[e].a] = paired[edges[e].b] = 1; keepE.push(edges[e]); }
                edges = keepE;
            }
        }
        var depthN = stacks >= 14 ? 3 : 2, widths = [2.4, 1.5, 1.2], made = 0;
        for (var e = 0; e < edges.length; e++) {
            var A = nodes[edges[e].a], B = nodes[edges[e].b];
            var dx = B.x - A.x, dy = B.y - A.y, bend = (R2() - 0.5)*0.5;
            var mx = (A.x + B.x)/2 - dy*bend, my = (A.y + B.y)/2 + dx*bend, pts = [];
            for (var s = 0; s <= 40; s++) { var t = s/40; pts.push({x: (1-t)*(1-t)*A.x + 2*(1-t)*t*mx + t*t*B.x, y: (1-t)*(1-t)*A.y + 2*(1-t)*t*my + t*t*B.y}); }
            var trial = [], ok = true;
            for (var d = 0; d < depthN && top - d > deep; d++) {
                var z = top - d, band = strokePath(pts, mw*widths[d]);
                var next = cUnion(L[z].paths, band);
                if (holeCount(next)) { ok = false; break; }
                trial.push({z: z, paths: next, band: band});
            }
            if (!ok) continue;
            for (var t = 0; t < trial.length; t++) { L[trial[t].z].paths = trial[t].paths; touched[trial[t].z] = 1; }
            made++;
        }
        storyLog.push(made + ' channel(s), ' + chMode);
    }

    // Rock: what is left of the top layer, kept clear of every cut by two walls.
    var inner = [toClip([{x: bbox.minX, y: bbox.minY}, {x: bbox.maxX, y: bbox.minY}, {x: bbox.maxX, y: bbox.maxY}, {x: bbox.minX, y: bbox.maxY}])];

    // 4. Tide line: a stepped band across the rock, broken where the pools are.
    if ($fx.getParam('tideline') == "line") {
        var ang = oceanAngle !== null ? oceanAngle : R2()*Math.PI*2;
        var nx = Math.cos(ang), ny = Math.sin(ang), ux = -ny, uy = nx;
        var cx = bbox.minX + drawareawide/2, cy = bbox.minY + drawareahigh/2;
        var off = minDim*(0.12 + R2()*0.2);
        var span = Math.hypot(drawareawide, drawareahigh)/2, W = mw*2.4, W2 = mw*1.3;
        var k1 = (Math.PI*2)/(minDim*(0.5 + R2()*0.4)), p1 = R2()*Math.PI*2, a1 = minDim*0.03;
        var line = [], line2 = [];
        for (var u = -span; u <= span; u += 4) {
            var v = off + a1*Math.sin(u*k1 + p1) + (noise.get(u*0.01 + 3.3, 7.1, 9.9)/WARP_NOISE_RANGE - 0.5)*minDim*0.05;
            line.push({x: cx + u*ux + v*nx, y: cy + u*uy + v*ny});
            var v2 = v + (W - W2)/2;
            line2.push({x: cx + u*ux + v2*nx, y: cy + u*uy + v2*ny});
        }
        var keepOut = clipperOffset(L[top].paths, mw*2);
        var room = cDiff(clipperOffset(inner, -mw*2.5), keepOut);
        var tl = bigPieces(cInter(strokePath(line, W), room), minHoleUnits2*1.5);
        var tl2 = bigPieces(cInter(cInter(strokePath(line2, W2), tl), cDiff(clipperOffset(inner, -mw*2.5), clipperOffset(L[top - 1].paths, mw*2))), minHoleUnits2*1.2);
        if (tl.length) {
            L[top].paths = cUnion(L[top].paths, tl); touched[top] = 1;
            if (tl2.length && top - 1 > deep) { L[top - 1].paths = cUnion(L[top - 1].paths, tl2); touched[top - 1] = 1; }
            extrasTop = extrasTop.concat(tl);
        }
        storyLog.push('tide line in ' + tl.length + ' piece(s)');
    }

    // 5. Rock texture: barnacle pits, thickest near the pool rims and on the ocean side.
    var tex = $fx.getParam('texture');
    if (tex != "none") {
        var rMin = Math.sqrt(minHoleUnits2/Math.PI)*1.15, rMax = rMin*2.1;
        var blocked = clipperOffset(L[top].paths, mw*2 + rMax);
        var nearRim = clipperOffset(L[top].paths, mw*2 + rMax*4);
        var placed = [], tries = tex == "heavy" ? 9000 : 6000, extra = tex == "heavy" ? mw*1.2 : mw*2;
        var thresh = tex == "heavy" ? 0.42 : 0.56;
        for (var t = 0; t < tries; t++) {
            var x = bbox.minX + rMax + mw*3 + R2()*(drawareawide - 2*(rMax + mw*3));
            var y = bbox.minY + rMax + mw*3 + R2()*(drawareahigh - 2*(rMax + mw*3));
            var dens = noise.get(x*0.012 + 50.5, y*0.012 + 20.2, 4.4)/WARP_NOISE_RANGE;
            if (insideAny(nearRim, x, y)) dens += 0.15; else dens -= 0.1;
            if (oceanAngle !== null) dens += 0.18*((x - (bbox.minX + drawareawide/2))*Math.cos(oceanAngle) + (y - (bbox.minY + drawareahigh/2))*Math.sin(oceanAngle))/(minDim/2);
            if (dens < thresh || R2() > (dens - thresh)*4) continue;
            var r = rMin + (rMax - rMin)*Math.pow(R2(), 1.5);
            var clash = false;
            for (var k = 0; k < placed.length; k++) if (Math.hypot(placed[k].x - x, placed[k].y - y) < placed[k].r + r + mw*1.6 + extra) { clash = true; break; }
            if (clash || insideAny(blocked, x, y) || insideAny(extrasTop, x, y)) continue;
            if (extrasTop.length && insideAny(clipperOffset(extrasTop, mw*2 + r), x, y)) continue;
            placed.push({x: x, y: y, r: r});
        }
        var pitsTop = [], pitsBelow = [];
        for (var k = 0; k < placed.length; k++) {
            var q = placed[k], rot = R2()*Math.PI, asp = 0.8 + R2()*0.2, wob = [R2(), R2(), R2()];
            var shape = function(rr){ return polar(q.x, q.y, 18, function(th){ var a = th - rot; return rr*(1 + 0.1*Math.sin(3*a + wob[0]*6) + 0.06*Math.sin(5*a + wob[1]*6))/Math.sqrt(Math.pow(Math.cos(a), 2) + Math.pow(Math.sin(a)/asp, 2)); }); };
            pitsTop = pitsTop.concat(shape(q.r));
            if (q.r*0.5*asp >= rMin) pitsBelow = pitsBelow.concat(shape(q.r*0.5));
        }
        if (pitsTop.length) { L[top].paths = cUnion(L[top].paths, pitsTop); touched[top] = 1; }
        if (pitsBelow.length && top - 1 > deep) { L[top - 1].paths = cUnion(L[top - 1].paths, pitsBelow); touched[top - 1] = 1; }
        storyLog.push(placed.length + ' barnacle pits (' + pitsBelow.length + ' two layers deep)');
    }

    for (var z in touched) {
        var cleaned = cleanRegion(L[z].paths);
        if (cleaned.report.islands || cleaned.report.holes) storyLog.push('layer ' + z + ' backstop: ' + cleaned.report.islands + ' island(s), ' + cleaned.report.holes + ' small hole(s)');
        L[z] = cleaned;
    }
    console.log('[story] ' + storyLog.join('; '));
}
applyStory(basin);



var features = {};
var renderTime;

paper.view.autoUpdate = false;

(async () => {

//---- Draw the Layers

// Clipper cold-start guard: the very first boolean op silently returns empty
// if it runs before paper.js has yielded once. Force one update + a macrotask
// so the first real op below isn't the cold one (would drop the bottom layer).
paper.view.update();
await new Promise(resolve => setTimeout(resolve, 0));

for (z = 0; z < stacks; z++) {
    pz=z*prange;
    
    drawFrame(z); // Draw the initial frame
    solid(z);

         //-----Draw each layer
        if(z<stacks-1 && z!=0 ){
            if (z==stacks-2){oset = minOffset}else{oset = ~~(minOffset*(stacks-z-1))}
            var li = R.random_int(12, 12);
            for (l=0;l<li;l++){
                //somelines(z); 
            }
            

        }


        
    if (z > 0 && basin.levels[z].paths.length) {
        cut(z, _fromClipperPaths(basin.levels[z].paths));
    }

    frameIt(z);// finish the layer with a final frame cleanup 

    cutMarks(z);
    hanger(z);// add hanger holes
    if (z == stacks-1) {signature(z);}// sign the top layer
    sheet[z].scale(2.2);
    sheet[z].position = new Point(paper.view.viewSize.width/2, paper.view.viewSize.height/2);
   
    var group = new Group(sheet[z]);
    
    console.log(z)//Show layer completed in console

    paper.view.update();
    await new Promise(resolve => setTimeout(resolve, 0));

}//end z loop

//--------- Finish up the preview ----------------------- 

    // Build the features and trigger an fxhash preview
    features = {};
    features.Size =  ~~(wide/100/ratio)+" x "+~~(high/100/ratio)+" inches";
    features.Width = ~~(wide/100/ratio);
    features.Height = ~~(high/100/ratio);
    features.Depth = Math.round(stacks*paperThickness/25.4*10000)/10000;
    features.Layers = stacks;
    features.Wells = basin.wells.length;
    features.Placement = $fx.getParam('placement');
    features.Pools = poolStyle;
    features.Shading = $fx.getParam('shading');
    features.Life = $fx.getParam('life');
    features.Ripples = $fx.getParam('ripples');
    features.Texture = $fx.getParam('texture');
    features.HeartPool = $fx.getParam('heart');
    features.People = peopleCount;
    features.Channels = $fx.getParam('channels');
    features.TideLine = $fx.getParam('tideline');
    features.Ocean = $fx.getParam('ocean');
    for (l=stacks;l>0;l--){
    var key = "layer: "+(stacks-l+1)
    features[key] = colors[l-1].Name
    }
    console.log(features);
    $fx.features(features);
    //$fx.preview();

//Begin send to studio.shawnkemp.art **************************************************************
     // Only set the API base if the renderer hasn't injected one — otherwise we
     // clobber __STUDIO_API_BASE__ and push artifacts to the wrong environment.
     if (!window.__STUDIO_API_BASE__) {
         studioAPI.setApiBase('https://studio-shawnkemp-art.vercel.app');
     }
     if(new URLSearchParams(window.location.search).get('skart')){sendAllExports()};
//End send to studio.shawnkemp.art **************************************************************

      var finalTime = new Date().getTime();
    renderTime = (finalTime - initialTime)/1000
    console.log ('Render took : ' +  renderTime.toFixed(2) + ' seconds' );

    paper.view.autoUpdate = true;
    paper.view.update();

})();

async function sendAllExports() {

        paper.view.update();
        // Send canvas as PNG
        await studioAPI.sendCanvas(myCanvas, $fx.hash, $fx.hash+".png");

        // Send SVG
        await studioAPI.sendSVG(project.exportSVG({asString: true}), $fx.hash, $fx.hash+".svg");

        // send colors
        var content = JSON.stringify(features,null,2);

        // Send text/JSON
        await studioAPI.sendText(JSON.stringify(colors), $fx.hash, "Colors-"+$fx.hash+".json");

        // 2. Add frame
        floatingframe();
        paper.view.update();
        // 3. Framed PNGs (Black, White, Walnut, Maple)
        var frameOptions = [
            { name: "Black", hex: "#1f1f1f" },
            { name: "White", hex: "#f9f9f9" },
            { name: "Walnut", hex: "#60513D" },
            { name: "Maple", hex: "#ebd9c0" }
        ];
        for (var i = 0; i < frameOptions.length; i++) {
            woodframe.style = { fillColor: frameOptions[i].hex };
            var fileName = "Framed" + frameOptions[i].name + "-" + $fx.hash;
            paper.view.update();

            await studioAPI.sendCanvas(myCanvas,  $fx.hash, fileName+".png");
        }
        // 4. Remove frame
        floatingframe();
        // 5. Blueprint SVG
        for (var z = 0; z < stacks; z++) {
            sheet[z].style = {
                fillColor: null,
                strokeWidth: 0.1,
                strokeColor: lightburn[stacks - z - 1].Hex,
                shadowColor: null,
                shadowBlur: null,
                shadowOffset: null
            };
            sheet[z].selected = true;
        }
        paper.view.update();

        // Send SVG
        await studioAPI.sendSVG(project.exportSVG({asString: true}), $fx.hash, "Blueprint-" + $fx.hash+".svg");
        // 6. Plotting SVG
        for (var z = 0; z < stacks; z++) {
            sheet[z].style = {
                fillColor: null,
                strokeWidth: 0.1,
                strokeColor: plottingColors[stacks - z - 1].Hex,
                shadowColor: null,
                shadowBlur: null,
                shadowOffset: null
            };
            sheet[z].selected = true;
        }
        for (var z = 0; z < stacks; z++) {
            if (z < stacks - 1) {
                for (var zs = z + 1; zs < stacks; zs++) {
                    var old = sheet[z];
                    sheet[z] = clipSubtract(sheet[z], sheet[zs]);
                    old.remove();
                }
            }
        }
        paper.view.update();
        // Send SVG
        await studioAPI.sendSVG(project.exportSVG({asString: true}), $fx.hash, "Plotting-" + $fx.hash+".svg");

        // Send features
        await studioAPI.sendFeatures($fx.hash, features);

        console.log("All exports sent!");
        studioAPI.signalComplete();
    }


      

//vvvvvvvvvvvvvvv PROJECT FUNCTIONS vvvvvvvvvvvvvvv 
 
function somelines(z){
        p = []
        y = R.random_int(0, high);
        p[0]=new Point(0,y)
        y2 = R.random_int(0, high);
        p[1]=new Point(wide,y2)
        lines = new Path.Line (p[0],p[1]); 
        mesh = PaperOffset.offsetStroke(lines, minOffset,{ cap: 'butt' });
        mesh.flatten(4);
        mesh.smooth();
        lines.remove();
        join(z,mesh); 
        mesh.remove();

    
}




//^^^^^^^^^^^^^ END PROJECT FUNCTIONS ^^^^^^^^^^^^^ 




//--------- Helper functions ----------------------- 

function floatingframe(){
    var frameWide=~~(34*ratio);var frameReveal = ~~(12*ratio);
  if (framegap.isEmpty()){
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(~~(wide+frameReveal*2), ~~(high+frameReveal*2)), framradius)
        var insideframe = new Path.Rectangle(new Point(frameReveal, frameReveal),new Size(wide, high)) 
        framegap = clipSubtract(outsideframe, insideframe);
        outsideframe.remove();insideframe.remove();
        framegap.scale(2.2);
        framegap.position = new Point(paper.view.viewSize.width/2, paper.view.viewSize.height/2);
        framegap.style = {fillColor: '#1A1A1A', strokeColor: "#1A1A1A", strokeWidth: 1*ratio};
    } else {framegap.removeChildren()} 
    
    if (woodframe.isEmpty()){
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide+frameWide*2+frameReveal*2, high+frameWide*2+frameReveal*2), framradius)
        var insideframe = new Path.Rectangle(new Point(frameWide, frameWide),new Size(wide+frameReveal*2, high+frameReveal*2)) 
        woodframe = clipSubtract(outsideframe, insideframe);
        outsideframe.remove();insideframe.remove();
        woodframe.scale(2.2);
        woodframe.position = new Point(paper.view.viewSize.width/2, paper.view.viewSize.height/2);
        var framegroup = new Group(woodframe);
        woodframe.style = {fillColor: frameColor, strokeColor: "#60513D", strokeWidth: 2*ratio,shadowColor: new Color(0,0,0,[0.5]),shadowBlur: 20,shadowOffset: new Point(10*2.2, 10*2.2)};
    } else {woodframe.removeChildren()} 
    //fileName = "Framed-"+$fx.hash;
}

function rangeInt(range,x,y,z){
    var v = ~~(range-(noise.get(x,y,z)*range*2));
    return (v);
}

// Add shape s to sheet z
function join(z,s){
    var old = sheet[z];
    sheet[z] = clipUnite(s, sheet[z]);
    old.remove();
    s.remove();
}

// Subtract shape s from sheet z
function cut(z,s){
    var old = sheet[z];
    sheet[z] = clipSubtract(sheet[z], s);
    old.remove();
    s.remove();
}

function drawFrame(z){
    var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide, high), framradius)
    var insideframe = new Path.Rectangle(new Point(framewidth, framewidth),new Size(wide-framewidth*2, high-framewidth*2)) 
    //var outsideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2);
    //var insideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2-framewidth);


    sheet[z] = clipSubtract(outsideframe, insideframe);
    outsideframe.remove();insideframe.remove();
}


function solid(z){
    outsideframe = new Path.Rectangle(new Point(1,1),new Size(wide-1, high-1), framradius)
    //outsideframe = new Path.Circle(new Point(wide/2),wide/2)
    var old = sheet[z];
    sheet[z] = clipUnite(sheet[z], outsideframe);
    old.remove();
    outsideframe.remove();
}



function frameIt(z){
        //Trim to size
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide, high), framradius)
        //var outsideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2);
        var old = sheet[z];
        sheet[z] = clipIntersect(outsideframe, sheet[z]);
        old.remove();
        outsideframe.remove();

        //Make sure there is still a solid frame
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide, high), framradius)
        var insideframe = new Path.Rectangle(new Point(framewidth, framewidth),new Size(wide-framewidth*2, high-framewidth*2))
        //var outsideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2);
        //var insideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2-framewidth);

        var frame = clipSubtract(outsideframe, insideframe);
        outsideframe.remove();insideframe.remove();
        var old = sheet[z];
        sheet[z] = clipUnite(sheet[z], frame);
        old.remove();
        frame.remove();
         
        
        sheet[z].style = {fillColor: colors[z].Hex, strokeColor: linecolor.Hex, strokeWidth: 1*ratio,shadowColor: new Color(0,0,0,[0.3]),shadowBlur: 20,shadowOffset: new Point((stacks-z)*2.3, (stacks-z)*2.3)};
}

function cutMarks(z){
    if (z<stacks-1 && z!=0) {
          for (etch=0;etch<stacks-z;etch++){
                var layerEtch = new Path.Circle(new Point(50+etch*10,25),2)
                cut(z,layerEtch)
            } 
        }
}

function signature(z){
    shawn = new CompoundPath(sig);
    shawn.strokeColor = 'green';
    shawn.fillColor = 'green';
    shawn.strokeWidth = 1;
    shawn.scale(ratio*.9)
    shawn.position = new Point(wide-framewidth-~~(shawn.bounds.width/2), high-framewidth+~~(shawn.bounds.height));
    cut(z,shawn)
}

function hanger (z){
    // Mounting holes, counted from the back layer (z = 0).
    // Sizes are physical diameters in mm and stay the same at every print size.
    var smallHoleMM = 7, smallHoleLayers = 3;  // back layers: small holes
    var largeHoleMM = 12, largeHoleLayers = 1; // next layers: large holes, then none
    if (scale <= 0 || z >= stacks-1 || z >= smallHoleLayers + largeHoleLayers) return;
    var unitsPerMM = 100/25.4*ratio; // 100 units = 1 inch at 8x10
    var r = (z < smallHoleLayers ? smallHoleMM : largeHoleMM)/2*unitsPerMM;

    // Side holes: circles
    layerEtch = new Path.Circle(new Point(framewidth/2, framewidth), r)
    cut(z,layerEtch)

    layerEtch = new Path.Circle(new Point(wide-framewidth/2, framewidth), r)
    cut(z,layerEtch)

    // Center hole: rounded slot, twice as wide as it is tall
    layerEtch = new Path.Rectangle(new Point(wide/2, framewidth/2),new Size(r*4, r*2), r)
    layerEtch.position = new Point(wide/2,framewidth/2);   
    cut(z,layerEtch)
}




//--------- Interaction functions -----------------------
var interactiontext = "Interactions\nB = Blueprint mode\nV = Export SVG\nP = Export PNG\nC = Export colors as TXT\nE = Show layers\nF = Add floating frame\nL = Format for plotting"

view.onDoubleClick = function(event) {
    alert(interactiontext);
    console.log(project.exportJSON());
    //canvas.toBlob(function(blob) {saveAs(blob, tokenData.hash+'.png');});
};

document.addEventListener('keypress', (event) => {

       //Save as SVG 
       if(event.key == "v") {
            var url = "data:image/svg+xml;utf8," + encodeURIComponent(paper.project.exportSVG({asString:true}));
            var key = [];for (l=stacks;l>0;l--){key[stacks-l] = colors[l-1].Name;}; 
            var svg1 = "<!--"+key+"-->" + paper.project.exportSVG({asString:true})
            var url = "data:image/svg+xml;utf8," + encodeURIComponent(svg1);
            var link = document.createElement("a");
            link.download = fileName;
            link.href = url;
            link.click();
            }


        if(event.key == "f") {
            floatingframe();
            
        }
        
        if(event.key == "1") {
            frameColor = {"Hex":"#4C46380", "Name":"Black"};
            fileName = "FramedBlack-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
        if(event.key == "2") {
            frameColor = {"Hex":"#f9f9f9","Name":"White"};
            fileName = "FramedWhite-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
        if(event.key == "3") {
            frameColor = {"Hex":"#60513D","Name":"Walnut"};
            fileName = "FramedWalnut-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
        if(event.key == "4") {
            frameColor = {"Hex":"#ebd9c0","Name":"Maple"};
            fileName = "FramedMaple-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
            
        if(event.key == "V") {
            fileName = "Vector-"+$fx.hash;
        }  


       //Format for Lightburn
       if(event.key == "b") {
        fileName = "blueprint-"+$fx.hash;
            for (z=0;z<stacks;z++){
                sheet[z].style = {fillColor: null,strokeWidth: .1,strokeColor: lightburn[stacks-z-1].Hex,shadowColor: null,shadowBlur: null,shadowOffset: null}
                sheet[z].selected = true;}
            }

       //Format for plotting
       if(event.key == "l") {
            fileName = "Plotting-"+$fx.hash;

            for (z=0;z<stacks;z++){
            sheet[z].style = {fillColor: null,strokeWidth: .1,strokeColor: plottingColors[stacks-z-1].Hex,shadowColor: null,shadowBlur: null,shadowOffset: null}
            sheet[z].selected = true;
            }
        
            for (z=0;z<stacks;z++){
                if (z<stacks-1){
                    for (zs=z+1;zs<stacks;zs++){
                        var old = sheet[z];
                        sheet[z] = clipSubtract(sheet[z], sheet[zs]);
                        old.remove();
                    }
                }
                console.log("optimizing")
            }
        }

        //new hash
        if(event.key == " ") {
            setquery("fxhash",null);
            location.reload();
            }

        //help
       if(event.key == "h" || event.key == "/") {
            alert(interactiontext);
            }
             
        //Save as PNG
        if(event.key == "p") {
            canvas.toBlob(function(blob) {saveAs(blob, fileName+'.png');});
            }

        //Export colors as txt
        if(event.key == "c") {
            content = JSON.stringify(features,null,2);
            console.log(content);
            var filename = "Colors-"+$fx.hash + ".txt";
            var blob = new Blob([content], {type: "text/plain;charset=utf-8"});
            saveAs(blob, filename);
            }

        //send to studio.shawnkemp.art
        if(event.key == "s") {
            sendAllExports()
            }  

       //Explode the layers     
       if(event.key == "e") {   
            //floatingframe();  
            h=0;t=0;maxwidth=3000;
               for (z=0; z<sheet.length; z++) { 
               sheet[z].scale(1000/2300)   
               sheet[z].position = new Point(wide/2,high/2);        
                    sheet[z].position.x += wide*h;
                    sheet[z].position.y += high*t;
                    sheet[z].selected = true;
                    if (wide*(h+2) > panelWide) {maxwidth=wide*(h+1);h=0;t++;} else{h++};
                    }  
            paper.view.viewSize.width = maxwidth;
            paper.view.viewSize.height = high*(t+1);
           }
 
}, false); 
}