// Spacing between consecutive page requests to one endpoint.
export function pauseBetweenPages(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 500));
}
