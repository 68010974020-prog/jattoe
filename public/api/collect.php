<?php
/* Receives one page view or one event from the site (sent with navigator.sendBeacon). */
define('JATTOE_API', 1);
require __DIR__ . '/_lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['ok' => false], 405);
$raw = file_get_contents('php://input', false, null, 0, 4096);
$in = json_decode($raw ?: '', true);
if (!is_array($in)) json_out(['ok' => false], 400);

$ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|wget|python/i', $ua)) json_out(['ok' => true, 'skipped' => 'bot']);

$type = $in['t'] ?? '';
$day = today();
$visitor = substr(hash('sha256', secret_salt() . "|$day|" . client_ip() . "|$ua"), 0, 16);

function device_of(string $ua, int $w): string {
    if (preg_match('/iPad|Tablet/i', $ua) || (preg_match('/Android/i', $ua) && !preg_match('/Mobile/i', $ua))) return 'แท็บเล็ต';
    if (preg_match('/Mobi|iPhone|Android/i', $ua) || ($w > 0 && $w < 768)) return 'มือถือ';
    return 'คอมพิวเตอร์';
}
function browser_of(string $ua): string {
    foreach (['Edg/' => 'Edge', 'OPR/' => 'Opera', 'SamsungBrowser' => 'Samsung Internet', 'Line/' => 'LINE', 'FBAN' => 'Facebook', 'FBAV' => 'Facebook', 'Instagram' => 'Instagram', 'Firefox/' => 'Firefox', 'Chrome/' => 'Chrome', 'Safari/' => 'Safari'] as $k => $v)
        if (stripos($ua, $k) !== false) return $v;
    return 'อื่น ๆ';
}
function os_of(string $ua): string {
    foreach (['Windows' => 'Windows', 'iPhone' => 'iOS', 'iPad' => 'iPadOS', 'Android' => 'Android', 'Mac OS' => 'macOS', 'Linux' => 'Linux'] as $k => $v)
        if (stripos($ua, $k) !== false) return $v;
    return 'อื่น ๆ';
}
function source_of(string $ref): string {
    if ($ref === '') return 'เข้าตรง / ไม่ระบุ';
    $host = strtolower(parse_url($ref, PHP_URL_HOST) ?: '');
    $host = preg_replace('/^(www\.|m\.|l\.|lm\.)/', '', $host);
    if ($host === '' || $host === 'jattoe.com') return '';
    if (preg_match('/(^|\.)google\./', $host)) return 'Google';
    if (preg_match('/facebook\.com|fb\.com/', $host)) return 'Facebook';
    if (preg_match('/bing\.com/', $host)) return 'Bing';
    if (preg_match('/instagram\.com/', $host)) return 'Instagram';
    if (preg_match('/tiktok\.com/', $host)) return 'TikTok';
    if (preg_match('/line\.me/', $host)) return 'LINE';
    if (preg_match('/pantip\.com/', $host)) return 'Pantip';
    if (preg_match('/youtube\.com|youtu\.be/', $host)) return 'YouTube';
    if (preg_match('/(t\.co|twitter\.com|x\.com)$/', $host)) return 'X (Twitter)';
    return clean($host, 60);
}

with_lock(function () use ($in, $type, $day, $visitor, $ua) {
    $d = read_store("day-$day", []);
    foreach (['paths', 'sources', 'devices', 'browsers', 'os', 'events', 'shop', 'guides'] as $k) $d[$k] = $d[$k] ?? [];
    $d['pv'] = $d['pv'] ?? 0;
    $d['uv'] = $d['uv'] ?? 0;
    $d['ev'] = $d['ev'] ?? 0;
    $ids = read_store("ids-$day", []);
    $isNew = !isset($ids[$visitor]);

    if ($type === 'pv') {
        $path = clean((string)($in['p'] ?? '/'), 120);
        if ($path === '' || $path[0] !== '/') $path = '/';
        $path = preg_replace('/\?.*$/', '', $path);
        $d['pv']++;
        bump($d['paths'], $path);
        if ($isNew) {
            $d['uv']++;
            $ids[$visitor] = 1;
            write_store("ids-$day", $ids);
            bump($d['devices'], device_of($ua, (int)($in['w'] ?? 0)));
            bump($d['browsers'], browser_of($ua));
            bump($d['os'], os_of($ua));
        }
        $src = source_of(clean((string)($in['r'] ?? ''), 300));
        if ($src !== '') bump($d['sources'], $src);
    } elseif ($type === 'ev') {
        $name = clean((string)($in['n'] ?? ''), 40);
        if (!preg_match('/^[a-z_]+$/', $name)) return;
        $d['ev']++;
        bump($d['events'], $name);
        $detail = clean((string)($in['d'] ?? ''), 100);
        if ($name === 'shop_click' && $detail !== '') bump($d['shop'], $detail);
    } else {
        return;
    }
    write_store("day-$day", $d);

    // Who is on the site right now (last 5 minutes)
    $live = read_store('live', []);
    $now = time();
    $live[$visitor] = $now;
    foreach ($live as $k => $t) if ($now - $t > 300) unset($live[$k]);
    write_store('live', $live);
});

json_out(['ok' => true]);
