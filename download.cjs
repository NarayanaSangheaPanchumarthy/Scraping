const https = require('https');
const fs = require('fs');

const file = fs.createWriteStream("yt-dlp");
https.get("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp", function(response) {
  if (response.statusCode === 302) {
    https.get(response.headers.location, function(res) {
      res.pipe(file);
      file.on('finish', function() {
        file.close();
        fs.chmodSync("yt-dlp", "755");
        console.log("Download complete");
      });
    });
  } else {
    response.pipe(file);
    file.on('finish', function() {
      file.close();
      fs.chmodSync("yt-dlp", "755");
      console.log("Download complete");
    });
  }
});
