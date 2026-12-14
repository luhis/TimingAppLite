using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using DotNetBackend.Sapphire;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DotNetBackend.Tests.IntegrationTests;

public class DownstreamCompressionTests
{
    [Theory]
    [InlineData("gzip", HttpStatusCode.OK)]
    [InlineData("deflate", HttpStatusCode.OK)]
    [InlineData("br", HttpStatusCode.OK)]
    [InlineData("identity", HttpStatusCode.OK)]
    [InlineData("gzip", HttpStatusCode.ServiceUnavailable)]
    public async Task DefaultHttpClient_NegotiatesAndDecompressesResponses(string encoding, HttpStatusCode statusCode)
    {
        var ct = TestContext.Current.CancellationToken;
        var body = """{"message":"downstream response"}"""u8.ToArray();
        var payload = Compress(body, encoding);
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        try
        {
            var port = ((IPEndPoint)listener.LocalEndpoint).Port;
            var serverTask = RespondAsync(listener, payload, encoding, statusCode, ct);
            using var factory = new WebApplicationFactory<Program>();
            using var appClient = factory.CreateClient();
            using var client = factory.Services.GetRequiredService<IHttpClientFactory>().CreateClient();

            using var response = await client.GetAsync($"http://127.0.0.1:{port}/", ct);
            var requestHeaders = await serverTask;
            var acceptEncoding = requestHeaders.Split('\n')
                .Single(line => line.StartsWith("Accept-Encoding:", StringComparison.OrdinalIgnoreCase));

            acceptEncoding.Should().ContainEquivalentOf("gzip");
            acceptEncoding.Should().ContainEquivalentOf("deflate");
            acceptEncoding.Should().ContainEquivalentOf("br");
            response.StatusCode.Should().Be(statusCode);
            response.Content.Headers.ContentEncoding.Should().BeEmpty();
            (await response.Content.ReadAsByteArrayAsync(ct)).Should().Equal(body);
        }
        finally
        {
            listener.Stop();
        }
    }

    [Theory]
    [InlineData("gzip")]
    [InlineData("deflate")]
    [InlineData("br")]
    public async Task SiteName_ReadsCompressedResponseWithoutWaitingForBodyToFinish(string encoding)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(TestContext.Current.CancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(10));
        var ct = timeout.Token;
        var cachePath = Path.Combine(Path.GetTempPath(), $"TimingAppLite-compression-{Guid.NewGuid():N}.json");
        var listener = new TcpListener(IPAddress.Loopback, 0);
        var releaseServer = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        listener.Start();
        try
        {
            var port = ((IPEndPoint)listener.LocalEndpoint).Port;
            var serverTask = RespondWithPartialCompressedBodyAsync(listener, encoding, releaseServer.Task, ct);
            try
            {
                using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
                {
                    builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["ApiClient:SiteNameCachePath"] = cachePath
                    }));
                    builder.ConfigureServices(services => services.AddHttpClient(string.Empty)
                        .AddHttpMessageHandler(() => new RedirectToLoopbackHandler(port)));
                });
                using var appClient = factory.CreateClient();
                var api = factory.Services.GetRequiredService<IApiClient>();

                var siteName = await api.GetSiteName(1471, ct);

                siteName.Should().Be("CompleteTrack");
                serverTask.IsCompleted.Should().BeFalse("the response body is still being streamed");
            }
            finally
            {
                releaseServer.TrySetResult();
                await serverTask;
            }
        }
        finally
        {
            listener.Stop();
            File.Delete(cachePath);
        }
    }

    private sealed class RedirectToLoopbackHandler(int port) : DelegatingHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            request.RequestUri = new Uri($"http://127.0.0.1:{port}{request.RequestUri!.PathAndQuery}");
            return base.SendAsync(request, cancellationToken);
        }
    }

    private static async Task RespondWithPartialCompressedBodyAsync(TcpListener listener, string encoding, Task release, CancellationToken ct)
    {
        using var connection = await listener.AcceptTcpClientAsync(ct);
        await using var stream = connection.GetStream();
        using var reader = new StreamReader(stream, Encoding.ASCII, leaveOpen: true);
        while (await reader.ReadLineAsync(ct) is { Length: > 0 }) { }

        using var compressed = new MemoryStream();
        byte[] prefix;
        using (Stream compressor = encoding switch
        {
            "gzip" => new GZipStream(compressed, CompressionMode.Compress, leaveOpen: true),
            "deflate" => new DeflateStream(compressed, CompressionMode.Compress, leaveOpen: true),
            "br" => new BrotliStream(compressed, CompressionMode.Compress, leaveOpen: true),
            _ => throw new ArgumentOutOfRangeException(nameof(encoding))
        })
        {
            await compressor.WriteAsync("""<a href="?sitename=CompleteTrack&other=1">"""u8.ToArray(), ct);
            await compressor.FlushAsync(ct);
            prefix = compressed.ToArray();
        }

        var headers = Encoding.ASCII.GetBytes(
            $"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Encoding: {encoding}\r\nContent-Length: {prefix.Length + 1000}\r\nConnection: close\r\n\r\n");
        await stream.WriteAsync(headers, ct);
        await stream.WriteAsync(prefix, ct);
        await stream.FlushAsync(ct);
        await release.WaitAsync(ct);
    }

    private static byte[] Compress(byte[] body, string encoding)
    {
        if (encoding == "identity")
        {
            return body;
        }

        using var output = new MemoryStream();
        using (Stream compressor = encoding switch
        {
            "gzip" => new GZipStream(output, CompressionMode.Compress, leaveOpen: true),
            "deflate" => new DeflateStream(output, CompressionMode.Compress, leaveOpen: true),
            "br" => new BrotliStream(output, CompressionMode.Compress, leaveOpen: true),
            _ => throw new ArgumentOutOfRangeException(nameof(encoding))
        })
        {
            compressor.Write(body);
        }

        return output.ToArray();
    }

    private static async Task<string> RespondAsync(
        TcpListener listener, byte[] payload, string encoding, HttpStatusCode statusCode, CancellationToken ct)
    {
        using var connection = await listener.AcceptTcpClientAsync(ct);
        await using var stream = connection.GetStream();
        using var reader = new StreamReader(stream, Encoding.ASCII, leaveOpen: true);
        var headers = new StringBuilder();
        while (await reader.ReadLineAsync(ct) is { Length: > 0 } line)
        {
            headers.AppendLine(line);
        }

        var contentEncoding = encoding == "identity" ? "" : $"Content-Encoding: {encoding}\r\n";
        var responseHeaders = Encoding.ASCII.GetBytes(
            $"HTTP/1.1 {(int)statusCode} Test\r\nContent-Type: application/json\r\n{contentEncoding}Content-Length: {payload.Length}\r\nConnection: close\r\n\r\n");
        await stream.WriteAsync(responseHeaders, ct);
        await stream.WriteAsync(payload, ct);
        return headers.ToString();
    }
}
