function logmsg(msg) {
  common.getLogger("**********md_system_query.js**********").info(msg);
}

actions.syncDataSourceChoice = function ($,ns,request, response) {
  var externalSystemList = $.queryService.select("md_external_system").findAll();
  var externalSystemCodeList = common.arrayList();
  var externalSystemChoiceList = common.arrayList();
  for (var i = 0; i < externalSystemList.length; i++) {
    externalSystemCodeList.add(externalSystemList[i].code);
    var choiceMap = common.hashMap()
    choiceMap.put("category","data_source");
    choiceMap.put("value",externalSystemList[i].code);
    choiceMap.put("label",externalSystemList[i].name);
    externalSystemChoiceList.add(choiceMap);
  }
  $.queryService.delete("choice").eq("category","data_source").in("value",externalSystemCodeList).execute();
  $.queryService.batchInsert("choice",externalSystemChoiceList);

  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}
