using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Text;

public static class BoarAtlas
{
    const int Cell = 64;
    const int Key = 0x00ff00;

    static int R(int c) { return (c >> 16) & 255; }
    static int G(int c) { return (c >> 8) & 255; }
    static int B(int c) { return c & 255; }
    static int Rgb(int r, int g, int b) { return (r << 16) | (g << 8) | b; }
    static int SourcePixel(Bitmap source, int x, int y)
    {
        int color = source.GetPixel(x, y).ToArgb() & 0xffffff;
        if (G(color) > 50 && G(color) > R(color) + 28 && G(color) > B(color) + 25)
            return Key;
        if (G(color) > R(color) + 10 && G(color) > B(color) + 10)
            return 0x171119;
        return color;
    }

    static List<int[,]> Sample(Bitmap source)
    {
        var frames = new List<int[,]>();
        double step = source.Width / 256.0;
        for (int i = 0; i < 16; i++)
        {
            int column = i % 4;
            int row = i / 4;
            int left = (int)Math.Round(source.Width * column / 4.0);
            int right = (int)Math.Round(source.Width * (column + 1) / 4.0);
            int top = (int)Math.Round(source.Height * row / 4.0);
            int lower = (int)Math.Round(source.Height * (row + 1) / 4.0);
            int bottom = lower - 1;
            while (bottom > top)
            {
                int dark = 0;
                for (int x = left + (right - left) / 12; x < left + (right - left) * 62 / 100; x++)
                {
                    int p = SourcePixel(source, x, bottom);
                    if (p != Key && R(p) < 150 && G(p) < 115) dark++;
                }
                if (dark >= Math.Max(8, (right - left) * 0.04)) break;
                bottom--;
            }

            var frame = new int[Cell, Cell];
            for (int y = 0; y < Cell; y++)
            for (int x = 0; x < Cell; x++)
            {
                int srcX = Math.Min(right - 1, (int)Math.Floor(left + (x + 0.5) * step));
                int srcY = (int)Math.Round(bottom + 0.25 + (y - 59) * step);
                frame[x, y] = srcY < top || srcY >= lower ? Key : SourcePixel(source, srcX, srcY);
            }
            Console.WriteLine("frame {0} foot source y={1}", i + 1, bottom);
            frames.Add(frame);
        }
        return frames;
    }

    static void AlignFrontSoles(List<int[,]> sprites)
    {
        // Carry the sampled lower edge of the boots down one pixel where
        // nearest-neighbor sampling misses the thinner front sole.
        foreach (var span in new[] { new[] { 1, 30, 37 }, new[] { 8, 27, 33 }, new[] { 9, 26, 33 } })
        {
            var frame = sprites[span[0]];
            for (int x = span[1]; x <= span[2]; x++)
                frame[x, 59] = frame[x, 58];
        }
    }

    sealed class ColorWeight
    {
        public int Color;
        public int Count;
    }

    sealed class ColorBox
    {
        public List<ColorWeight> Colors;
        public Func<int, int> Channel;
        public double Score;

        public ColorBox(List<ColorWeight> colors)
        {
            Colors = colors;
            var channels = new Func<int, int>[] { R, G, B };
            var total = colors.Sum(c => c.Count);
            foreach (var channel in channels)
            {
                double center = colors.Sum(c => channel(c.Color) * c.Count) / (double)total;
                double variance = colors.Sum(c => Math.Pow(channel(c.Color) - center, 2) * c.Count);
                if (variance > Score)
                {
                    Score = variance;
                    Channel = channel;
                }
            }
        }

        public int Center()
        {
            var total = Colors.Sum(c => c.Count);
            return Rgb(
                (int)Math.Round(Colors.Sum(c => R(c.Color) * c.Count) / (double)total),
                (int)Math.Round(Colors.Sum(c => G(c.Color) * c.Count) / (double)total),
                (int)Math.Round(Colors.Sum(c => B(c.Color) * c.Count) / (double)total));
        }
    }

    static List<int> Palette(List<int[,]> frames)
    {
        var pixels = new Dictionary<int, int>();
        foreach (var frame in frames)
        foreach (var p in frame)
        {
            if (p == Key) continue;
            int count;
            pixels.TryGetValue(p, out count);
            pixels[p] = count + 1;
        }
        var boxes = new List<ColorBox> { new ColorBox(pixels
            .Select(p => new ColorWeight { Color = p.Key, Count = p.Value }).ToList()) };
        while (boxes.Count < 140)
        {
            var box = boxes.Where(b => b.Colors.Count > 1).OrderByDescending(b => b.Score).FirstOrDefault();
            if (box == null) break;
            var sorted = box.Colors.OrderBy(c => box.Channel(c.Color)).ToList();
            var median = sorted.Sum(c => c.Count) / 2;
            int split = 1;
            int weight = sorted[0].Count;
            while (weight < median && split < sorted.Count - 1)
                weight += sorted[split++].Count;
            boxes.Remove(box);
            boxes.Add(new ColorBox(sorted.GetRange(0, split)));
            boxes.Add(new ColorBox(sorted.GetRange(split, sorted.Count - split)));
        }
        var palette = new List<int> { Key };
        palette.AddRange(boxes.Select(b => b.Center()).Distinct());
        return palette;
    }

    static int Distance(int a, int b)
    {
        int r = R(a) - R(b), g = G(a) - G(b), blue = B(a) - B(b);
        return 2 * r * r + 3 * g * g + 2 * blue * blue;
    }

    static List<byte[]> Index(List<int[,]> frames, List<int> colors)
    {
        var mapped = new Dictionary<int, byte> { { Key, 0 } };
        var indexed = new List<byte[]>();
        foreach (var frame in frames)
        {
            var indices = new byte[Cell * Cell];
            for (int y = 0; y < Cell; y++)
            for (int x = 0; x < Cell; x++)
            {
                int p = frame[x, y];
                byte idx;
                if (!mapped.TryGetValue(p, out idx))
                {
                    int dist = int.MaxValue;
                    for (int c = 1; c < colors.Count; c++)
                    {
                        int next = Distance(p, colors[c]);
                        if (next >= dist) continue;
                        idx = (byte)c;
                        dist = next;
                    }
                    mapped[p] = idx;
                }
                indices[y * Cell + x] = idx;
            }
            indexed.Add(indices);
        }
        return indexed;
    }

    static void Sheet(List<byte[]> frames, List<int> colors, string path)
    {
        using (var image = new Bitmap(256, 256, PixelFormat.Format24bppRgb))
        {
            var palette = colors.Select(c => Color.FromArgb(c | unchecked((int)0xff000000))).ToArray();
            for (int i = 0; i < frames.Count; i++)
            {
                int ox = 64 * (i % 4), oy = 64 * (i / 4);
                for (int y = 0; y < Cell; y++)
                for (int x = 0; x < Cell; x++)
                    image.SetPixel(ox + x, oy + y, palette[frames[i][y * Cell + x]]);
            }
            image.Save(path, ImageFormat.Png);
        }
    }

    static void Gif(List<byte[]> frames, List<int> colors, string path)
    {
        using (var writer = new BinaryWriter(File.Create(path)))
        {
            writer.Write(Encoding.ASCII.GetBytes("GIF89a"));
            writer.Write((ushort)Cell);
            writer.Write((ushort)Cell);
            writer.Write(new byte[] { 0xf7, 0, 0 });
            for (int i = 0; i < 256; i++)
            {
                int c = i < colors.Count ? colors[i] : 0;
                writer.Write(new byte[] { (byte)R(c), (byte)G(c), (byte)B(c) });
            }
            writer.Write(new byte[] { 0x21, 0xff, 11 });
            writer.Write(Encoding.ASCII.GetBytes("NETSCAPE2.0"));
            writer.Write(new byte[] { 3, 1, 0, 0, 0 });
            foreach (var frame in frames)
            {
                writer.Write(new byte[] { 0x21, 0xf9, 4, 8, 9, 0, 0, 0, 0x2c });
                writer.Write((ushort)0);
                writer.Write((ushort)0);
                writer.Write((ushort)Cell);
                writer.Write((ushort)Cell);
                writer.Write(new byte[] { 0, 8 });
                var bytes = new List<byte>();
                int bits = 0, buffer = 0;
                Action<int> code = value =>
                {
                    buffer |= value << bits;
                    bits += 9;
                    while (bits >= 8)
                    {
                        bytes.Add((byte)buffer);
                        buffer >>= 8;
                        bits -= 8;
                    }
                };
                for (int i = 0; i < frame.Length; i++)
                {
                    if (i % 240 == 0) code(256);
                    code(frame[i]);
                }
                code(257);
                if (bits > 0) bytes.Add((byte)buffer);
                for (int start = 0; start < bytes.Count; start += 255)
                {
                    int count = Math.Min(255, bytes.Count - start);
                    writer.Write((byte)count);
                    writer.Write(bytes.GetRange(start, count).ToArray());
                }
                writer.Write((byte)0);
            }
            writer.Write((byte)0x3b);
        }
    }

    public static void Build(string sourcePath, string prefix, bool draft)
    {
        List<int[,]> sprites;
        using (var source = new Bitmap(sourcePath))
            sprites = Sample(source);
        if (!draft)
        {
            AlignFrontSoles(sprites);
            sprites[15] = sprites[0];
        }
        var colors = Palette(sprites);
        var frames = Index(sprites, colors);
        Sheet(frames, colors, prefix + ".png");
        if (!draft) Gif(frames, colors, prefix + ".gif");
    }
}
