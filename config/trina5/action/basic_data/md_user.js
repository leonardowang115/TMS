function logmsg(msg) {
    common.getLogger("**********md_user.js**********").info(msg);
}

// 基础数据失效启用
actions.save_md_user_organization = function($,namespace, request, response) {
    var aux = request.body.aux;
    var userPage = aux.userPage;
    var userPage__org = aux.userPage__org;
    var userGid =  userPage.domain_name + '.' + userPage.user_xid;
    logmsg("aux===========" + aux);
    logmsg("userPage===========" + userPage);
    logmsg("userPage__org===========" + userPage__org);

    var insertRows = userPage__org.get("rows");
    $.queryService.delete("md_user_organization").eq("user_gid",userGid).execute();
    var insertList = common.arrayList();
    for (var i = 0; i < insertRows.length; i++) {
      var insertMap = common.hashMap();
      logmsg("insertRows[i]._TX_CODE===========" + insertRows[i]._TX_CODE);
      if (insertRows[i]._TX_CODE != 'D') {
        insertMap.put("user_gid",userGid);
        insertMap.put("company_id",insertRows[i].company_id);
        insertMap.put("company_code",insertRows[i].company_code);
        insertMap.put("company_name",insertRows[i].company_name);
        insertMap.put("business_unit_id",insertRows[i].business_unit_id);
        insertMap.put("business_unit_code",insertRows[i].business_unit_code);
        insertMap.put("business_unit_name",insertRows[i].business_unit_name);
        insertMap.put("department_id",insertRows[i].department_id);
        insertMap.put("department_code",insertRows[i].department_code);
        insertMap.put("department_name",insertRows[i].department_name);
        insertMap.put("working_group_id",insertRows[i].working_group_id);
        insertMap.put("working_group_code",insertRows[i].working_group_code);
        insertMap.put("working_group_name",insertRows[i].working_group_name);
        insertMap.put("working_group_sub_id",insertRows[i].working_group_sub_id);
        insertMap.put("working_group_sub_code",insertRows[i].working_group_sub_code);
        insertMap.put("working_group_sub_name",insertRows[i].working_group_sub_name);
        insertList.add(insertMap);
      }
    }
    $.queryService.batchInsert("md_user_organization",insertList);
}
