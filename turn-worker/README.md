# tb-turn（たわーばとる用の中継サーバー）

モバイル回線どうしでもネット対戦がつながるように、Cloudflare の TURN（中継）を使うための小さな仲介プログラムです。

- 本物の TURN キーは Cloudflare の中（シークレット）にだけ置き、ゲームには1日で切れる合言葉だけを渡します。
- tkcy3.github.io のゲームからだけ使えます。
- Cloudflare Realtime TURN は毎月 1,000GB まで無料です。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/tkcy3/tower-battle/tree/main/turn-worker)
