import { StyleSheet, Text, type TextStyle } from 'react-native';

type Props = {
  names: string | null | undefined;
  color: string;
  fontSize?: number;
  style?: TextStyle;
};

export function ArticleTagLabels({ names, color, fontSize = 11, style }: Props) {
  if (!names) return null;
  return (
    <Text style={[styles.tags, { color, fontSize }, style]} numberOfLines={1}>
      {names}
    </Text>
  );
}

const styles = StyleSheet.create({
  tags: {
    marginTop: 8,
  },
});
