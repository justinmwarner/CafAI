/**
 * A profile's title on one line, "<long bag name>… v12": the name may
 * shorten with an ellipsis, the version never does. The coach's bag header
 * and the Shot view's heading both name a version this way.
 */
import Box from '@mui/material/Box';
import { splitVersionTitle } from '../coach/version.ts';

export function TitleWithVersion({ title }: { title: string }) {
  const { name, suffix } = splitVersionTitle(title);
  return (
    <Box component="span" sx={{ display: 'flex', minWidth: 0 }}>
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {name}
      </Box>
      {suffix ? (
        <Box component="span" sx={{ flexShrink: 0, whiteSpace: 'pre' }}>
          {suffix}
        </Box>
      ) : null}
    </Box>
  );
}
