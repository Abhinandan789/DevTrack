namespace DevTrack.Application.DTOs.Applications;

public class CreateApplicationRequest
{
    public Guid JobId { get; set; }
    public string? Title { get; set; }
    public string? Company { get; set; }
    public string? Location { get; set; }
    public string? Url { get; set; }
    public string? Source { get; set; }
    public string? Notes { get; set; }
}
