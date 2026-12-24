# Public library data
Source for monthly ranks, author metadata and aggregated changes in cumulative loans is 국립중앙도서관 도서관 정보나루 (https://data4library.kr). Group counts are positive differences for common entries in consecutive snapshots, not confirmed circulation. Official ISBN indexes retain source URLs. No original workbooks or local library records are published. Missing sources preserve the last successful file. Use the DATA4LIBRARY_API_KEY Actions secret and run Refresh public library feeds on main.

Use Run workflow → api_only after setting DATA4LIBRARY_API_KEY in repository Actions secrets. A failed overall run can still publish validated partial files. Inspect annotations for unavailable sources.
