function logmsg(msg){
    common.getLogger("********project_interface********").info(msg);
}
/**
 * 项目接口
 */
actions.project_interface = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ jsonData)
    var data=JSON.parse(jsonData)
    var message;
    var code;
    var insert_project_list =common.arrayList();
    var update_project_list =common.arrayList();
    var insert_project_map  = common.hashMap();

    logmsg("-----------data.isActive---------"+ data.isActive)
    if(common.isNullOrEmpty(data.projectCode)){
        message = "项目编码不能为空";
        code = "400";
    }else if(common.isNullOrEmpty(data.isActive)){
        message = "是否启用不能为空";
        code = "400";
    }
    //查询数据库中是否存在接口中的数据
    if (common.isNullOrEmpty(message)){
        var project_new = $.queryService.select("md_project").eq("project_code",data.projectCode).findAll();
        //判断是否为新增还是修改，如果project_new.leath>0,说明数据已经存在走修改流程
        if(project_new.length>0){
            insert_project_map.put('id',project_new[0].id)
            insert_project_map.put('project_code',data.projectCode)
            insert_project_map.put('project_name',data.projectCode)
            insert_project_map.put('description',data.description)
            insert_project_map.put('is_active',data.isActive)
            insert_project_map.put('version',project_new[0].version)
            insert_project_map.put('effective_date',data.effectiveDate)
            insert_project_map.put('expiration_date',data.expirationDate)
            insert_project_map.put('data_source',"ERP")
            insert_project_map.put('parent_value_set_name',data.parentValueSetName)
            insert_project_map.put('flex_value_rule_name',data.flexValueRuleName)
            insert_project_map.put('rule_description',data.ruleDescription)
            insert_project_map.put('range',data.range)
            insert_project_map.put('flex_value_low',data.flexValueLow)
            insert_project_map.put('flex_value_high',data.flexValueHigh)
            insert_project_map.put('develop_regional_code',data.developRegionalCode)
            insert_project_map.put('develop_regional_description',data.developRegionalDescription)
            insert_project_map.put('ledger_name',data.ledgerName)
            insert_project_map.put('ledger_code',data.ledgerCode)
            insert_project_map.put('ledger_state',data.ledgerState)
            insert_project_map.put('enabled_flag',data.enabledFlag)
            insert_project_map.put('last_update_date',data.lastUpdateDate)
            insert_project_map.put('set_of_books_id',data.setOfBooksId)
            insert_project_map.put('organization_id',data.organizationId)
            insert_project_map.put('currency_code',data.currencyCode)
            update_project_list.add(insert_project_map)
        }else{
            insert_project_map.put('project_code',data.projectCode)
            insert_project_map.put('project_name',data.projectCode)
            insert_project_map.put('description',data.description)
            insert_project_map.put('is_active',data.isActive)
            insert_project_map.put('effective_date',data.effectiveDate)
            insert_project_map.put('expiration_date',data.expirationDate)
            insert_project_map.put('data_source',"ERP")
            insert_project_map.put('parent_value_set_name',data.parentValueSetName)
            insert_project_map.put('flex_value_rule_name',data.flexValueRuleName)
            insert_project_map.put('rule_description',data.ruleDescription)
            insert_project_map.put('range',data.range)
            insert_project_map.put('flex_value_low',data.flexValueLow)
            insert_project_map.put('flex_value_high',data.flexValueHigh)
            insert_project_map.put('develop_regional_code',data.developRegionalCode)
            insert_project_map.put('develop_regional_description',data.developRegionalDescription)
            insert_project_map.put('ledger_name',data.ledgerName)
            insert_project_map.put('ledger_code',data.ledgerCode)
            insert_project_map.put('ledger_state',data.ledgerState)
            insert_project_map.put('enabled_flag',data.enabledFlag)
            insert_project_map.put('last_update_date',data.lastUpdateDate)
            insert_project_map.put('set_of_books_id',data.setOfBooksId)
            insert_project_map.put('organization_id',data.organizationId)
            insert_project_map.put('currency_code',data.currencyCode)
            insert_project_list.add(insert_project_map)
        }
        if(update_project_list.length>0){
            $.queryService.batchUpdate("md_project",update_project_list,"project_name","description","is_active","effective_date","expiration_date","currency_code","data_source","parent_value_set_name","flex_value_rule_name","rule_description","range","flex_value_low","flex_value_high","develop_regional_code","develop_regional_description","ledger_name","ledger_code","ledger_state","enabled_flag","last_update_date","set_of_books_id","organization_id");
            message = "修改成功";
            code = "200";
        }
        if(insert_project_list.length>0){
            $.queryService.batchInsert("md_project", insert_project_list);
            message = "新增成功";
            code = "200";
        }
    }
    response.code = code;
    response.message = message;
    common.insertInterfaceLogCommon ($,"tm_erp_interface_log","project_interface","项目接口",jsonData,response,"ERP")
}