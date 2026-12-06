$ErrorActionPreference = 'Stop'
cd 'C:\Users\Eastw Engineering\Documents\Gudong\social\tiktok01'
$ff = 'C:\Users\Eastw Engineering\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin\ffmpeg.exe'
$probe = 'C:\Users\Eastw Engineering\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin\ffprobe.exe'

$d = @(5.6, 8.2, 8.2, 7.2, 6.8)
$rate = @(0.00045, 0.00035, 0.00035, 0.00040, 0.00030)

for ($i = 1; $i -le 5; $i++) {
  $dur = $d[$i-1]
  $fr = [int]($dur * 30)
  $r = $rate[$i-1]
  $vf = "scale=2160:3840,zoompan=z=min(zoom+$r\,1.08):x=iw/2-(iw/zoom/2):y=ih/2-(ih/zoom/2):d=$fr`:s=1080x1920:fps=30,format=yuv420p"
  & $ff -y -loglevel error -loop 1 -i "s$i.png" -vf $vf -t $dur -r 30 -c:v libx264 -preset medium -crf 18 "clip$i.mp4"
}

$o1 = $d[0] - 0.4
$o2 = $o1 + $d[1] - 0.4
$o3 = $o2 + $d[2] - 0.4
$o4 = $o3 + $d[3] - 0.4

$fc = "[0:v][1:v]xfade=transition=fade:duration=0.4:offset=$o1[v1];" +
      "[v1][2:v]xfade=transition=fade:duration=0.4:offset=$o2[v2];" +
      "[v2][3:v]xfade=transition=fade:duration=0.4:offset=$o3[v3];" +
      "[v3][4:v]xfade=transition=fade:duration=0.4:offset=$o4,fade=t=in:st=0:d=0.4,fade=t=out:st=33.4:d=1.0[vout]"

& $ff -y -loglevel error -i clip1.mp4 -i clip2.mp4 -i clip3.mp4 -i clip4.mp4 -i clip5.mp4 `
  -filter_complex $fc -map "[vout]" -an -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p "video-only.mp4"

& $ff -y -loglevel error -i video-only.mp4 -i vo3.wav `
  -filter_complex "[1:a]adelay=500|500,apad=pad_dur=3[aout]" `
  -map 0:v -map "[aout]" -c:v copy -c:a aac -b:a 192k -shortest "gudong-tiktok-01.mp4"

& $probe -v error -show_entries format=duration,size -of default=nw=1 "gudong-tiktok-01.mp4"
& $probe -v error -show_entries stream=codec_name,width,height,r_frame_rate -of default=nw=1 "gudong-tiktok-01.mp4"