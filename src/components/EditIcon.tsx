import FontAwesome5 from '@expo/vector-icons/FontAwesome5';

const EDIT_ICON_COLOR = 'rgb(158, 158, 158)';
const EDIT_ICON_SIZE = 18;

export function EditIcon({ dimmed }: { dimmed?: boolean }) {
  return (
    <FontAwesome5
      name="edit"
      size={EDIT_ICON_SIZE}
      color={EDIT_ICON_COLOR}
      style={dimmed ? { opacity: 0.45 } : undefined}
    />
  );
}
