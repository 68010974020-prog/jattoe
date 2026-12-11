<?php
/* Statistics for the admin dashboard. Needs the admin password (header X-Admin-Key). */
define('JATTOE_API', 1);
require __DIR__ . '/_lib.php';

$cfgFile = __DIR__ . '/config.php';
$cfg = is_file($cfgFile) ? include $cfgFile : null;
if (!is_array($cfg) || empty($cfg['hash'])) json_out(['ok' => false, 'error' => 'not_configured'], 503);

// Slow down password guessing: at most 8 wrong tries per 15 minutes from one address.
$who = substr(hash('sha256', secret_salt() . client_ip()), 0, 16);
$fails = read_store('fails', []);
$now = time();
foreach ($fails as $k => $v) if ($now - ($v['t'] ?? 0) > 900) unset($fails[$k]);
$all = 0;
foreach ($fails as $v) $all += $v['n'] ?? 0;
if (($fails[$who]['n'] ?? 0) >= 8 || $all >= 40) json_out(['ok' => false, 'error' => 'too_many'], 429);

$key = (string)($_SERVER['HTTP_X_ADMIN_KEY'] ?? '');
$calc = hash_pbkdf2('sha256', $key, $cfg['salt'], (int)$cfg['iter'], 64);
if ($key === '' || !hash_equals($cfg['hash'], $calc)) {
    $fails[$who] = ['n' => ($fails[$who]['n'] ?? 0) + 1, 't' => $now];
    write_store('fails', $fails);
    usleep(400000);
    json_out(['ok' => false, 'error' => 'wrong_password'], 401);
}
if (isset($fails[$who])) { unset($fails[$who]); write_store('fails', $fails); }

$days = max(1, min(366, (int)($_GET['days'] ?? 30)));
$tz = new DateTimeZone('Asia/Bangkok');
$series = [];
$totals = ['pv' => 0, 'uv' => 0, 'ev' => 0];
$lists = ['paths' => [], 'sources' => [], 'devices' => [], 'browsers' => [], 'os' => [], 'events' => [], 'shop' => []];
for ($i = $days - 1; $i >= 0; $i--) {
    $date = (new DateTime('now', $tz))->modify("-$i day")->format('Y-m-d');
    $d = read_store("day-$date", []);
    $series[] = ['date' => $date, 'pv' => $d['pv'] ?? 0, 'uv' => $d['uv'] ?? 0, 'ev' => $d['ev'] ?? 0];
    foreach ($totals as $k => $_) $totals[$k] += $d[$k] ?? 0;
    foreach ($lists as $k => $_) foreach (($d[$k] ?? []) as $name => $n) $lists[$k][$name] = ($lists[$k][$name] ?? 0) + $n;
}
foreach ($lists as $k => $m) { arsort($m); $lists[$k] = array_slice($m, 0, 50, true); }

$live = read_store('live', []);
$online = 0;
foreach ($live as $t) if ($now - $t <= 300) $online++;

json_out(['ok' => true, 'days' => $days, 'today' => today(), 'online' => $online, 'totals' => $totals, 'series' => $series, 'lists' => $lists]);
