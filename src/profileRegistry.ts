import zhCN from '../profiles/zh-CN.json';
import { LanguageProfile } from './symbols';

// 新语言：把 JSON 放到 profiles/，在这里导入并追加到列表末尾。
export const languageProfiles: LanguageProfile[] = [
	zhCN as LanguageProfile,
];

export function languageProfile(id: string): LanguageProfile | undefined {
	return languageProfiles.find(profile => profile.id === id);
}
