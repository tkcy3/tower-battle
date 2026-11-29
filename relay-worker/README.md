# tb-relay（たわーばとる用の中継サーバー）

ネット対戦のやりとりを中継する、小さなプログラムです。モバイル回線どうしでもつながります。

- Cloudflare Workers の無料プランで動きます（カード登録不要）。無料の上限をこえた日は止まるだけで、お金はかかりません。
- 部屋ごとに1つの「部屋」（Durable Object）ができて、2人のやりとりを受けわたします。中身は保存しません。
- tkcy3.github.io のゲームからだけ使えます。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/tkcy3/tower-battle/tree/main/relay-worker)
