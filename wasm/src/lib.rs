//! 3D Logo Studio — Rust contour extraction engine.
//!
//! Pipeline:
//!   1. RGBA image -> binary mask (alpha / luminance threshold, optional border-connected
//!      background removal for flat JPG backgrounds).
//!   2. Morphological cleanup (close/open) to remove edge noise.
//!   3. Exact pixel-boundary tracing (directed edge segments -> linked loops).
//!   4. Ramer-Douglas-Peucker simplification in pixel space.
//!   5. Hole/island detection by containment parity.
//!   6. Normalization to a centered 2-unit coordinate space (y up).

use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct TraceOptions {
    alpha_threshold: u8,
    luminance_threshold: u8,
    use_luminance: bool,
    invert: bool,
    bg_color: Option<Vec<u8>>,
    bg_tolerance: u8,
    remove_bg_from_borders: bool,
    cleanup: u8,
    simplify: f32,
    min_area: f32,
    max_shapes: usize,
}

impl Default for TraceOptions {
    fn default() -> Self {
        Self {
            alpha_threshold: 24,
            luminance_threshold: 200,
            use_luminance: false,
            invert: false,
            bg_color: None,
            bg_tolerance: 28,
            remove_bg_from_borders: true,
            cleanup: 0,
            simplify: 1.0,
            min_area: 12.0,
            max_shapes: 512,
        }
    }
}

#[derive(Serialize)]
struct ShapeOut {
    outer: Vec<[f32; 2]>,
    holes: Vec<Vec<[f32; 2]>>,
    area: f32,
}

#[derive(Serialize)]
struct TraceResult {
    shapes: Vec<ShapeOut>,
    width: u32,
    height: u32,
    loops: usize,
    points: usize,
    engine: &'static str,
}

#[derive(Clone)]
struct Loop {
    pts: Vec<[f32; 2]>,
    area: f32,
    depth: usize,
    parent: Option<usize>,
    hole_of: Option<usize>,
}

#[wasm_bindgen]
pub fn engine_version() -> String {
    format!("logo-engine {} (rust/wasm)", env!("CARGO_PKG_VERSION"))
}

#[wasm_bindgen]
pub fn trace_rgba(
    data: &[u8],
    width: u32,
    height: u32,
    options: JsValue,
) -> Result<JsValue, JsValue> {
    let opts: TraceOptions = serde_wasm_bindgen::from_value(options).unwrap_or_default();
    let w = width as usize;
    let h = height as usize;
    if w == 0 || h == 0 {
        return Err(JsValue::from_str("empty image"));
    }
    if data.len() < w * h * 4 {
        return Err(JsValue::from_str("RGBA buffer is smaller than width*height*4"));
    }

    let mut mask = build_mask(data, w, h, &opts);
    if opts.invert {
        for v in mask.iter_mut() {
            *v = if *v > 0 { 0 } else { 1 };
        }
    }
    if opts.cleanup > 0 {
        mask = close(&mask, w, h, opts.cleanup as usize);
        mask = open(&mask, w, h, opts.cleanup as usize);
    }

    let raw_loops = trace_mask(&mask, w, h);
    let scale = (w.max(h) as f32) / 2.0;
    let mut loops: Vec<Loop> = Vec::new();
    let mut total_points = 0usize;

    for raw in raw_loops {
        let simplified = simplify_closed(&raw, opts.simplify.max(0.0));
        if simplified.len() < 3 {
            continue;
        }
        let area = polygon_area(&simplified);
        if area.abs() < opts.min_area {
            continue;
        }
        total_points += simplified.len();
        loops.push(Loop {
            pts: simplified,
            area: area.abs(),
            depth: 0,
            parent: None,
            hole_of: None,
        });
    }

    // Containment analysis. Larger loops are candidates for parents.
    let mut order: Vec<usize> = (0..loops.len()).collect();
    order.sort_by(|&a, &b| loops[b].area.partial_cmp(&loops[a].area).unwrap_or(std::cmp::Ordering::Equal));

    let mut depth = vec![0usize; loops.len()];
    let mut parent: Vec<Option<usize>> = vec![None; loops.len()];
    for &i in order.iter() {
        let probe = loops[i].pts[0];
        let mut best: Option<usize> = None;
        for &j in order.iter() {
            if j == i || loops[j].area <= loops[i].area + 0.001 {
                continue;
            }
            if point_in_polygon(probe, &loops[j].pts) {
                match best {
                    None => best = Some(j),
                    Some(b) => {
                        if loops[j].area < loops[b].area {
                            best = Some(j);
                        }
                    }
                }
            }
        }
        parent[i] = best;
        depth[i] = match best {
            Some(p) => depth[p] + 1,
            None => 0,
        };
    }

    for i in 0..loops.len() {
        loops[i].parent = parent[i];
        loops[i].depth = depth[i];
    }

    // Assign each hole to its nearest even-depth ancestor (the shape that owns it).
    for i in 0..loops.len() {
        if loops[i].depth % 2 == 1 {
            let mut p = loops[i].parent;
            while let Some(idx) = p {
                if loops[idx].depth % 2 == 0 {
                    loops[i].hole_of = Some(idx);
                    break;
                }
                p = loops[idx].parent;
            }
        }
    }

    let mut shapes: Vec<ShapeOut> = Vec::new();
    for i in 0..loops.len() {
        if loops[i].depth % 2 != 0 {
            continue;
        }
        let mut holes: Vec<Vec<[f32; 2]>> = Vec::new();
        for j in 0..loops.len() {
            if loops[j].hole_of == Some(i) {
                holes.push(normalize_loop(&loops[j].pts, w, h, scale));
            }
        }
        let outer = normalize_loop(&loops[i].pts, w, h, scale);
        if outer.len() < 3 {
            continue;
        }
        shapes.push(ShapeOut {
            outer,
            holes,
            area: loops[i].area,
        });
    }

    shapes.sort_by(|a, b| b.area.partial_cmp(&a.area).unwrap_or(std::cmp::Ordering::Equal));
    shapes.truncate(opts.max_shapes.max(1));

    let result = TraceResult {
        shapes,
        width,
        height,
        loops: loops.len(),
        points: total_points,
        engine: "rust-wasm",
    };
    serde_wasm_bindgen::to_value(&result).map_err(|e| JsValue::from_str(&e.to_string()))
}

fn build_mask(data: &[u8], w: usize, h: usize, opts: &TraceOptions) -> Vec<u8> {
    let mut mask = vec![0u8; w * h];
    let bg = opts.bg_color.as_ref().and_then(|c| {
        if c.len() >= 3 {
            Some([c[0], c[1], c[2]])
        } else {
            None
        }
    });
    let tol = opts.bg_tolerance as i32;
    let tol2 = tol * tol * 3;

    for y in 0..h {
        for x in 0..w {
            let idx = (y * w + x) * 4;
            let r = data[idx] as i32;
            let g = data[idx + 1] as i32;
            let b = data[idx + 2] as i32;
            let a = data[idx + 3];
            let mut fg = a >= opts.alpha_threshold;
            if fg && opts.use_luminance {
                let lum = (0.299 * r as f32 + 0.587 * g as f32 + 0.114 * b as f32) as i32;
                fg = lum >= opts.luminance_threshold as i32;
            }
            mask[y * w + x] = if fg { 1 } else { 0 };
        }
    }

    // Border-connected background removal (flat-color JPG backgrounds).
    if let Some(bgc) = bg {
        if opts.remove_bg_from_borders && opts.bg_tolerance > 0 {
            let mut visited = vec![0u8; w * h];
            let mut stack: Vec<usize> = Vec::new();
            for x in 0..w {
                seed_bg(data, &mask, &mut visited, &mut stack, x, 0, w, bgc, tol2);
                seed_bg(data, &mask, &mut visited, &mut stack, x, h - 1, w, bgc, tol2);
            }
            for y in 0..h {
                seed_bg(data, &mask, &mut visited, &mut stack, 0, y, w, bgc, tol2);
                seed_bg(data, &mask, &mut visited, &mut stack, w - 1, y, w, bgc, tol2);
            }
            while let Some(p) = stack.pop() {
                let x = p % w;
                let y = p / w;
                mask[p] = 0;
                if x > 0 {
                    seed_bg(data, &mask, &mut visited, &mut stack, x - 1, y, w, bgc, tol2);
                }
                if x + 1 < w {
                    seed_bg(data, &mask, &mut visited, &mut stack, x + 1, y, w, bgc, tol2);
                }
                if y > 0 {
                    seed_bg(data, &mask, &mut visited, &mut stack, x, y - 1, w, bgc, tol2);
                }
                if y + 1 < h {
                    seed_bg(data, &mask, &mut visited, &mut stack, x, y + 1, w, bgc, tol2);
                }
            }
        }
    }
    mask
}

#[allow(clippy::too_many_arguments)]
fn seed_bg(
    data: &[u8],
    mask: &[u8],
    visited: &mut [u8],
    stack: &mut Vec<usize>,
    x: usize,
    y: usize,
    w: usize,
    bgc: [u8; 3],
    tol2: i32,
) {
    let p = y * w + x;
    if visited[p] != 0 || mask[p] == 0 {
        return;
    }
    let idx = p * 4;
    let dr = data[idx] as i32 - bgc[0] as i32;
    let dg = data[idx + 1] as i32 - bgc[1] as i32;
    let db = data[idx + 2] as i32 - bgc[2] as i32;
    if dr * dr + dg * dg + db * db <= tol2 {
        visited[p] = 1;
        stack.push(p);
    }
}

fn dilate(src: &[u8], w: usize, h: usize, r: usize) -> Vec<u8> {
    if r == 0 {
        return src.to_vec();
    }
    let mut tmp = vec![0u8; w * h];
    for y in 0..h {
        for x in 0..w {
            let x0 = x.saturating_sub(r);
            let x1 = (x + r).min(w - 1);
            let mut v = 0u8;
            for xx in x0..=x1 {
                if src[y * w + xx] > 0 {
                    v = 1;
                    break;
                }
            }
            tmp[y * w + x] = v;
        }
    }
    let mut out = vec![0u8; w * h];
    for y in 0..h {
        let y0 = y.saturating_sub(r);
        let y1 = (y + r).min(h - 1);
        for x in 0..w {
            let mut v = 0u8;
            for yy in y0..=y1 {
                if tmp[yy * w + x] > 0 {
                    v = 1;
                    break;
                }
            }
            out[y * w + x] = v;
        }
    }
    out
}

fn erode(src: &[u8], w: usize, h: usize, r: usize) -> Vec<u8> {
    if r == 0 {
        return src.to_vec();
    }
    let mut tmp = vec![0u8; w * h];
    for y in 0..h {
        for x in 0..w {
            let x0 = x.saturating_sub(r);
            let x1 = (x + r).min(w - 1);
            let mut v = 1u8;
            for xx in x0..=x1 {
                if src[y * w + xx] == 0 {
                    v = 0;
                    break;
                }
            }
            tmp[y * w + x] = v;
        }
    }
    let mut out = vec![0u8; w * h];
    for y in 0..h {
        let y0 = y.saturating_sub(r);
        let y1 = (y + r).min(h - 1);
        for x in 0..w {
            let mut v = 1u8;
            for yy in y0..=y1 {
                if tmp[yy * w + x] == 0 {
                    v = 0;
                    break;
                }
            }
            out[y * w + x] = v;
        }
    }
    out
}

fn close(mask: &[u8], w: usize, h: usize, r: usize) -> Vec<u8> {
    erode(&dilate(mask, w, h, r), w, h, r)
}

fn open(mask: &[u8], w: usize, h: usize, r: usize) -> Vec<u8> {
    dilate(&erode(mask, w, h, r), w, h, r)
}

/// Trace the boundary of every foreground component into directed loops.
/// Segments are generated along pixel edges (foreground on the right when walking
/// clockwise in screen space) and linked by endpoint with a right-hand preference
/// at diagonal junctions.
fn trace_mask(mask: &[u8], w: usize, h: usize) -> Vec<Vec<[f32; 2]>> {
    let pw = w + 1;
    let mut head: Vec<u32> = vec![u32::MAX; pw * (h + 1)];
    let mut seg_start: Vec<u32> = Vec::new();
    let mut seg_dir: Vec<u8> = Vec::new();
    let mut next_seg: Vec<u32> = Vec::new();

    for y in 0..h {
        for x in 0..w {
            if mask[y * w + x] == 0 {
                continue;
            }
            if y == 0 || mask[(y - 1) * w + x] == 0 {
                add_segment(&mut head, &mut seg_start, &mut seg_dir, &mut next_seg, x, y, 0, pw);
            }
            if x + 1 == w || mask[y * w + x + 1] == 0 {
                add_segment(&mut head, &mut seg_start, &mut seg_dir, &mut next_seg, x + 1, y, 1, pw);
            }
            if y + 1 == h || mask[(y + 1) * w + x] == 0 {
                add_segment(&mut head, &mut seg_start, &mut seg_dir, &mut next_seg, x + 1, y + 1, 2, pw);
            }
            if x == 0 || mask[y * w + x - 1] == 0 {
                add_segment(&mut head, &mut seg_start, &mut seg_dir, &mut next_seg, x, y + 1, 3, pw);
            }
        }
    }

    let mut used = vec![false; seg_start.len()];
    let mut loops: Vec<Vec<[f32; 2]>> = Vec::new();
    let dx = [1i32, 0, -1, 0];
    let dy = [0i32, 1, 0, -1];

    for s in 0..seg_start.len() {
        if used[s] {
            continue;
        }
        let start_key = seg_start[s] as usize;
        let mut pts: Vec<[f32; 2]> = Vec::new();
        let mut cur = s as u32;
        let mut guard = 0usize;
        let mut closed = false;
        loop {
            guard += 1;
            if guard > seg_start.len() + 4 {
                break;
            }
            let key = seg_start[cur as usize] as usize;
            let dir = seg_dir[cur as usize] as i32;
            used[cur as usize] = true;
            let x = (key % pw) as i32;
            let y = (key / pw) as i32;
            pts.push([x as f32, y as f32]);
            let nx = x + dx[dir as usize];
            let ny = y + dy[dir as usize];
            let next_key = (ny as usize) * pw + nx as usize;
            if next_key == start_key {
                closed = true;
                break;
            }
            let mut best = u32::MAX;
            let mut best_score = 9i32;
            let mut cand = head[next_key];
            while cand != u32::MAX {
                let c = cand as usize;
                if !used[c] {
                    let cd = seg_dir[c] as i32;
                    let turn = ((cd - dir) + 4) % 4; // 0 straight, 1 right, 2 back, 3 left
                    let score = match turn {
                        1 => 0,
                        0 => 1,
                        3 => 2,
                        _ => 3,
                    };
                    if score < best_score {
                        best_score = score;
                        best = cand;
                    }
                }
                cand = next_seg[c];
            }
            if best == u32::MAX {
                break;
            }
            cur = best;
        }
        if closed && pts.len() >= 3 {
            loops.push(pts);
        }
    }
    loops
}

#[allow(clippy::too_many_arguments)]
fn add_segment(
    head: &mut [u32],
    seg_start: &mut Vec<u32>,
    seg_dir: &mut Vec<u8>,
    next_seg: &mut Vec<u32>,
    sx: usize,
    sy: usize,
    dir: u8,
    pw: usize,
) {
    let key = sy * pw + sx;
    let id = seg_dir.len() as u32;
    seg_start.push(key as u32);
    seg_dir.push(dir);
    next_seg.push(head[key]);
    head[key] = id;
}

fn simplify_closed(pts: &[[f32; 2]], eps: f32) -> Vec<[f32; 2]> {
    if pts.len() < 4 {
        return pts.to_vec();
    }
    let mut closed = pts.to_vec();
    closed.push(pts[0]);
    let mut simplified = rdp(&closed, eps);
    if simplified.len() > 1 {
        simplified.pop();
    }
    // Remove consecutive duplicates.
    let mut out: Vec<[f32; 2]> = Vec::with_capacity(simplified.len());
    for p in simplified {
        if let Some(last) = out.last() {
            if (last[0] - p[0]).abs() < 1e-4 && (last[1] - p[1]).abs() < 1e-4 {
                continue;
            }
        }
        out.push(p);
    }
    if out.len() > 2 {
        let first = out[0];
        let last = out[out.len() - 1];
        if (first[0] - last[0]).abs() < 1e-4 && (first[1] - last[1]).abs() < 1e-4 {
            out.pop();
        }
    }
    out
}

fn rdp(pts: &[[f32; 2]], eps: f32) -> Vec<[f32; 2]> {
    if pts.len() <= 2 || eps <= 0.0 {
        return pts.to_vec();
    }
    let mut keep = vec![false; pts.len()];
    keep[0] = true;
    keep[pts.len() - 1] = true;
    let mut stack = vec![(0usize, pts.len() - 1)];
    let eps2 = eps * eps;
    while let Some((a, b)) = stack.pop() {
        if b <= a + 1 {
            continue;
        }
        let p0 = pts[a];
        let p1 = pts[b];
        let mut max_d = 0.0f32;
        let mut max_i = a;
        for i in (a + 1)..b {
            let d = dist_sq_to_segment(pts[i], p0, p1);
            if d > max_d {
                max_d = d;
                max_i = i;
            }
        }
        if max_d > eps2 {
            keep[max_i] = true;
            stack.push((a, max_i));
            stack.push((max_i, b));
        }
    }
    let mut out = Vec::new();
    for (i, k) in keep.iter().enumerate() {
        if *k {
            out.push(pts[i]);
        }
    }
    out
}

fn dist_sq_to_segment(p: [f32; 2], a: [f32; 2], b: [f32; 2]) -> f32 {
    let vx = b[0] - a[0];
    let vy = b[1] - a[1];
    let wx = p[0] - a[0];
    let wy = p[1] - a[1];
    let len2 = vx * vx + vy * vy;
    if len2 <= 1e-8 {
        return wx * wx + wy * wy;
    }
    let t = ((wx * vx + wy * vy) / len2).clamp(0.0, 1.0);
    let dx = wx - t * vx;
    let dy = wy - t * vy;
    dx * dx + dy * dy
}

fn polygon_area(pts: &[[f32; 2]]) -> f32 {
    let mut sum = 0.0;
    for i in 0..pts.len() {
        let a = pts[i];
        let b = pts[(i + 1) % pts.len()];
        sum += a[0] * b[1] - b[0] * a[1];
    }
    sum * 0.5
}

fn point_in_polygon(p: [f32; 2], poly: &[[f32; 2]]) -> bool {
    let mut inside = false;
    let n = poly.len();
    let mut j = n - 1;
    for i in 0..n {
        let pi = poly[i];
        let pj = poly[j];
        if ((pi[1] > p[1]) != (pj[1] > p[1]))
            && (p[0] < (pj[0] - pi[0]) * (p[1] - pi[1]) / (pj[1] - pi[1] + 1e-12) + pi[0])
        {
            inside = !inside;
        }
        j = i;
    }
    inside
}

fn normalize_loop(pts: &[[f32; 2]], w: usize, h: usize, scale: f32) -> Vec<[f32; 2]> {
    pts.iter()
        .map(|p| {
            [
                (p[0] - w as f32 / 2.0) / scale,
                (h as f32 / 2.0 - p[1]) / scale,
            ]
        })
        .collect()
}
