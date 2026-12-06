$ErrorActionPreference='Stop'
cd 'C:\Users\Eastw Engineering\Documents\Gudong\social\tiktok01'
$ff='C:\Users\Eastw Engineering\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin\ffmpeg.exe'
$probe='C:\Users\Eastw Engineering\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin\ffprobe.exe'

function Build($cover, $src, $out) {
  & $ff -y -loglevel error -loop 1 -t 1.2 -i $cover -i $src `
    -filter_complex "[0:v]scale=1080:1920,fps=30,format=yuv420p[c];[1:v]scale=1080:1920,fps=30,format=yuv420p[v];[c][v]concat=n=2:v=1:a=0[vout];[1:a]adelay=1200|1200[aout]" `
    -map "[vout]" -map "[aout]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest $out
  & $probe -v error -show_entries format=duration,size -of default=nw=1 $out
}

Build 'cover-zh.png' 'gudong-tiktok-01.mp4' 'gudong-cn-cover.mp4'
Build 'cover-en.png' 'gudong-tiktok-01-en.mp4' 'gudong-en-cover.mp4'