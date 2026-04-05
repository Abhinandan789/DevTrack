namespace DevTrack.Application.DTOs.Applications;

public class CreateApplicationRequest
{
    public Guid JobId { get; set; }
    public string? Notes { get; set; }
}
